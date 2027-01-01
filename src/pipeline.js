import { recallPrompt, contractPrompt, buildPrompt, repairPrompt, scenarioPrompt, hunterPrompt, explainPrompt, assumptionsPrompt, challengerPrompt, reviewPrompt } from './prompts.js';
import { checkRecall, checkContract, checkScenarios, checkQuestions, checkAssumptions, checkVerdicts, scenarioProblems } from './validate.js';
import { extractCode } from './llm.js';
import { runVersion } from './sandbox.js';
import { findSplits } from './compare.js';
import { tightenedTicket } from './lock.js';

const SMOKE = [{ id: 'smoke', steps: [{ advance: { minutes: 1 } }] }];

export async function buildVersions(client, ticket, contract, agents, { slot = '', onEvent = () => {} } = {}) {
  return Promise.all(agents.map(async (agent, i) => {
    const id = `V${i + 1}`;
    const prompt = buildPrompt(ticket, contract);
    onEvent({ type: 'build:start', id, agent });
    try {
      let code = extractCode(await client.ask(agent, prompt, `${slot}${id}`));
      const smoke = async () => {
        const r = await runVersion(code, contract, SMOKE);
        return r.loadError ?? r.traces.smoke?.find((t) => t.kind === 'error')?.message ?? null;
      };
      let error = await smoke();
      if (error) {
        code = extractCode(await client.ask(agent, repairPrompt(prompt, code, error), `${slot}${id}:repair`));
        error = await smoke();
      }
      onEvent({ type: 'build:done', id, agent, error });
      return { id, agent, code, error };
    } catch (e) {
      onEvent({ type: 'build:done', id, agent, error: e.message });
      return { id, agent, code: null, error: e.message };
    }
  }));
}

export async function execute(contract, versions, scenarios) {
  const results = await Promise.all(versions.map((v) => runVersion(v.code, contract, scenarios)));
  return Object.fromEntries(versions.map((v, i) => [v.id, results[i].traces]));
}

const number = (list, contract, source, offset = 0) => list
  .filter((s) => !scenarioProblems(s, contract).length)
  .map((s, i) => ({ id: `T${offset + i + 1}`, source, title: s.title, steps: s.steps }));

function requireTwo(versions) {
  const ok = versions.filter((v) => !v.error);
  if (ok.length < 2) throw new Error(`only ${ok.length} version(s) could be built, need at least 2 to compare. ${versions.find((v) => v.error)?.error ?? ''}`);
  return ok;
}

/**
 * Agreement can hide a shared guess. For each one, build a version with only that
 * rule flipped. It counts only if execution shows every version on one side and the
 * challenger on the other; otherwise it is reported as unproven.
 */
async function challenge(client, planner, contract, usable, traces, items) {
  return Promise.all(items.map(async ({ a, scenario }, i) => {
    const id = `C${i + 1}`;
    try {
      const code = extractCode(await client.ask(planner, challengerPrompt(contract, usable[0].code, a), `challenger${i}`));
      const r = await runVersion(code, contract, [scenario]);
      const all = Object.fromEntries(usable.map((v) => [v.id, traces[v.id]]));
      const { splits, crashes } = findSplits(contract, [scenario], { ...all, [id]: r.traces });
      const s = splits[0];
      const proven = !crashes.length && splits.length === 1 && s.groups.length === 2 && s.groups[1].versions.join() === id;
      return { a, proven, split: s, challenger: { id, code, rule: a.alternative.rule } };
    } catch { return { a, proven: false }; }
  }));
}

/** Earlier decisions either settle something for this ticket, or clash with it and become a question. */
async function recall(client, planner, ticket, decisions) {
  const r = await client.askJson(planner, recallPrompt(ticket, decisions), checkRecall(ticket, decisions), 'recall');
  const byId = (id) => { const { feature, title, rule } = decisions.find((d) => d.id === id); return { feature, title, rule }; };
  return {
    feature: r.feature ?? null,
    earlier: decisions.filter((d) => r.applies.includes(d.id)).map((d) => byId(d.id)),
    clashes: r.conflicts.map((c) => {
      const d = byId(c.id);
      return {
        title: c.title, question: c.question, whyItMatters: c.whyItMatters, severity: 'high', kind: 'ambiguity', primary: null, splits: [],
        earlier: { ...d, ticketSays: c.ticketSays },
        options: { A: { label: 'Keep the earlier decision', rule: d.rule }, B: { label: 'Change it', rule: c.newRule } },
      };
    }),
  };
}

export async function analyse({ ticket: original, decisions = [], agents, planner, client, onEvent = () => {} }) {
  if (decisions.length) onEvent({ type: 'stage', name: `Comparing ${decisions.length} saved decision${decisions.length === 1 ? '' : 's'} with this ticket` });
  const { feature, earlier, clashes } = decisions.length ? await recall(client, planner, original, decisions) : { feature: null, earlier: [], clashes: [] };
  // Everyone works from the ticket plus what is already settled. Where they clash the ticket's words stand until the
  // user decides, but the rest of that decision still counts, or its undisputed half would be asked again.
  const settled = [...earlier, ...clashes.map((q) => ({ title: q.earlier.title, rule: q.options.B.rule }))];
  const ticket = settled.length ? tightenedTicket({ ticket: original, earlier: settled, questions: [] }, {}) : original;

  onEvent({ type: 'stage', name: 'Designing a neutral test interface' });
  const contract = await client.askJson(planner, contractPrompt(ticket), checkContract, 'contract');
  contract.forcedAssumptions = (contract.forcedAssumptions ?? []).filter((x) => typeof x === 'string');

  onEvent({ type: 'stage', name: `Building ${agents.length} versions, blind to each other` });
  const [versions, blind] = await Promise.all([
    buildVersions(client, ticket, contract, agents, { onEvent }),
    client.askJson(planner, scenarioPrompt(ticket, contract), checkScenarios(contract), 'scenarios'),
  ]);
  const usable = requireTwo(versions);
  const scenarios = number(blind.scenarios, contract, 'planned');

  onEvent({ type: 'stage', name: 'Hunting for situations that tell them apart' });
  const [hunt, shared] = await Promise.all([
    client.askJson(planner, hunterPrompt(ticket, contract, usable, scenarios), checkScenarios(contract), 'hunter'),
    client.askJson(planner, assumptionsPrompt(ticket, contract, usable), checkAssumptions(contract), 'assumptions'),
  ]);
  scenarios.push(...number(hunt.scenarios, contract, 'hunted', scenarios.length));
  const assumed = shared.assumptions.map((a) => {
    const [scenario] = number([a.scenario], contract, 'assumed', scenarios.length);
    scenarios.push(scenario);
    return { a, scenario };
  });

  onEvent({ type: 'stage', name: `Running ${scenarios.length} scenarios on every version` });
  const traces = await execute(contract, usable, scenarios);
  const found = findSplits(contract, scenarios, traces);

  onEvent({ type: 'stage', name: `Explaining ${found.splits.length} splits and challenging ${assumed.length} shared guesses` });
  const [explained, challenged] = await Promise.all([
    found.splits.length
      ? client.askJson(planner, explainPrompt(ticket, contract, usable, scenarios, found.splits, assumed.map((x) => x.a)), checkQuestions(found.splits), 'explain')
      : { questions: [] },
    challenge(client, planner, contract, usable, traces, assumed),
  ]);
  // A scenario on which versions already disagree is covered by an ordinary question.
  const repeated = new Set(explained.duplicates ?? []);
  const unanimous = challenged.filter(({ a }, i) => {
    if (repeated.has(`A${i + 1}`)) return false;
    const row = found.matrix[assumed.find((x) => x.a === a).scenario.id];
    return Object.values(row).every((camp) => camp === 0 || camp === null);
  });
  const proven = unanimous.filter((x) => x.proven).map(({ a, split, challenger }, i) => {
    const id = `S${found.splits.length + i + 1}`;
    return {
      split: { ...split, id, unanimous: true }, challenger,
      question: { title: a.title, question: a.question, whyItMatters: a.whyItMatters, severity: a.severity, kind: 'ambiguity', unanimous: true, primary: id, splits: [id], options: { A: a.current, B: a.alternative } },
    };
  });
  const sharedAssumptions = unanimous.filter((x) => !x.proven).map(({ a }) => ({ assumption: a.current.rule, ask: a.question }));

  const weight = (q) => (q.earlier ? -10 : 0) + (q.kind === 'defect' ? 10 : 0) + ['high', 'medium', 'low'].indexOf(q.severity);
  const questions = [...clashes, ...explained.questions, ...proven.map((x) => x.question)]
    .sort((x, y) => weight(x) - weight(y)).map((q, i) => ({ ...q, id: `Q${i + 1}` }));

  return {
    schema: 1, ticket: original, feature: feature ?? contract.title, earlier, planner, createdAt: new Date().toISOString(), contract, versions, scenarios, traces,
    ...found, splits: [...found.splits, ...proven.map((x) => x.split)], challengers: proven.map((x) => x.challenger), questions, sharedAssumptions,
  };
}

/** Returns the checks that other answers made out of date. The reviewer is not told which result is which. */
export async function reviewSuspects(client, planner, ticket, contract, suspects) {
  if (!suspects.length) return [];
  const flipped = (i) => i % 2 === 1;
  const cases = suspects.map((s, i) => ({
    id: `L${i + 1}`, steps: s.lock.steps,
    X: flipped(i) ? s.observed : s.lock.expect, Y: flipped(i) ? s.lock.expect : s.observed,
  }));
  const r = await client.askJson(planner, reviewPrompt(ticket, contract, cases), checkVerdicts(cases.map((c) => c.id)), 'review');
  return suspects.flatMap((s, i) => {
    const v = r.verdicts.find((x) => x.id === `L${i + 1}`);
    return v.follows === (flipped(i) ? 'X' : 'Y')
      ? [{ index: s.index, question: s.lock.question, title: s.lock.title, was: s.lock.expect, now: s.observed, reason: String(v.reason ?? '') }] : [];
  });
}
