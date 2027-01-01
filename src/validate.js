import { redact } from './llm.js';

const isStr = (s) => typeof s === 'string' && s.trim() !== '';
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

export function checkContract(c) {
  const p = [];
  if (!isObj(c)) return ['contract must be an object'];
  if (!isStr(c.title)) p.push('title is missing');
  if (!isStr(c.start) || Number.isNaN(Date.parse(c.start))) p.push('start must be an ISO datetime');
  if (!isObj(c.fixture)) p.push('fixture must be an object');
  for (const kind of ['actions', 'queries']) {
    if (!Array.isArray(c[kind]) || !c[kind].length) { p.push(`${kind} must be a non-empty array`); continue; }
    for (const x of c[kind]) {
      if (!isStr(x?.name)) p.push(`every entry in ${kind} needs a name`);
      if (!isObj(x?.input)) p.push(`${x?.name}: input must be an object`);
      if (kind === 'queries' && (!x?.returns || typeof x.returns !== 'object')) p.push(`${x?.name}: returns must be an object or one-element array`);
    }
    if (new Set(c[kind].map((x) => x?.name)).size !== c[kind].length) p.push(`${kind} has duplicate names`);
  }
  return p;
}

export function scenarioProblems(s, contract) {
  if (!isStr(s?.title) || !Array.isArray(s.steps) || !s.steps.length) return ['needs a title and steps'];
  const p = [];
  if (s.steps.length > 16) p.push('too many steps');
  s.steps.forEach((st, i) => {
    const kinds = ['act', 'query', 'advance'].filter((k) => st && st[k] !== undefined);
    if (kinds.length !== 1) return p.push(`step ${i + 1} must have exactly one of act, query, advance`);
    if (kinds[0] === 'advance') {
      const a = st.advance;
      const units = ['days', 'hours', 'minutes', 'seconds'];
      const ok = isObj(a) && Object.keys(a).every((k) => units.includes(k) && Number.isFinite(a[k]) && a[k] >= 0) && units.some((u) => a[u] > 0);
      if (!ok) p.push(`step ${i + 1}: advance must be a positive amount of days/hours/minutes`);
    } else {
      const list = kinds[0] === 'act' ? contract.actions : contract.queries;
      if (!list.some((x) => x.name === st[kinds[0]])) p.push(`step ${i + 1}: unknown ${kinds[0]} "${st[kinds[0]]}"`);
      if (st.input !== undefined && !isObj(st.input)) p.push(`step ${i + 1}: input must be an object`);
    }
  });
  if (!s.steps.some((st) => st?.query)) p.push('has no query, so nothing would be observed');
  return p;
}

/** Bad scenarios are dropped. Only a mostly unusable batch is sent back. */
export const checkScenarios = (contract) => (r) => {
  if (!Array.isArray(r?.scenarios)) return ['"scenarios" must be an array'];
  const bad = r.scenarios.flatMap((s, i) => scenarioProblems(s, contract).slice(0, 2).map((m) => `scenario ${i + 1}: ${m}`));
  const good = r.scenarios.filter((s) => !scenarioProblems(s, contract).length).length;
  return good >= Math.max(1, r.scenarios.length / 2) ? [] : bad.length ? bad : ['no scenarios'];
};

export const checkQuestions = (splits) => (r) => {
  if (!Array.isArray(r?.questions)) return ['"questions" must be an array'];
  const p = [], byId = new Map(splits.map((s) => [s.id, s])), seen = new Set();
  r.questions.forEach((q, i) => {
    const at = `question ${i + 1}`;
    for (const k of ['title', 'question', 'whyItMatters']) if (!isStr(q?.[k])) p.push(`${at}: ${k} is missing`);
    if (!['ambiguity', 'defect'].includes(q?.kind)) p.push(`${at}: kind must be ambiguity or defect`);
    if (!['high', 'medium', 'low'].includes(q?.severity)) p.push(`${at}: bad severity`);
    const s = byId.get(q?.primary);
    if (!s) return p.push(`${at}: primary "${q?.primary}" is not a split id`);
    if (!Array.isArray(q.splits) || !q.splits.includes(q.primary)) p.push(`${at}: splits must include the primary`);
    for (const id of q.splits ?? []) {
      if (!byId.has(id)) p.push(`${at}: unknown split ${id}`);
      if (seen.has(id)) p.push(`split ${id} is used twice`);
      seen.add(id);
    }
    const want = s.groups.map((g) => g.key).join(), got = Object.keys(q.options ?? {}).sort().join();
    if (want !== got) p.push(`${at}: options must be exactly ${want} (got ${got || 'none'})`);
    for (const [k, o] of Object.entries(q.options ?? {})) if (!isStr(o?.label) || !isStr(o?.rule)) p.push(`${at}: option ${k} needs label and rule`);
  });
  const missing = splits.filter((s) => !seen.has(s.id)).map((s) => s.id);
  if (missing.length) p.push(`splits not assigned to any question: ${missing.join(', ')}`);
  return p;
};

export const checkAssumptions = (contract) => (r) => {
  if (!Array.isArray(r?.assumptions)) return ['"assumptions" must be an array'];
  return r.assumptions.flatMap((a, i) => {
    const p = [];
    for (const k of ['title', 'question', 'whyItMatters']) if (!isStr(a?.[k])) p.push(`${k} is missing`);
    if (!['high', 'medium', 'low'].includes(a?.severity)) p.push('bad severity');
    for (const k of ['current', 'alternative']) if (!isStr(a?.[k]?.label) || !isStr(a?.[k]?.rule)) p.push(`${k} needs label and rule`);
    p.push(...scenarioProblems(a?.scenario, contract));
    return p.map((m) => `assumption ${i + 1}: ${m}`);
  });
};

const loose = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** A conflict has to quote the ticket, so a model cannot invent one. */
export const checkRecall = (ticket, decisions) => (r) => {
  if (!Array.isArray(r?.applies) || !Array.isArray(r?.conflicts)) return ['"applies" and "conflicts" must be arrays'];
  const p = [], ids = new Set(decisions.map((d) => d.id)), seen = new Set();
  if (r.feature != null && !decisions.some((d) => d.feature === r.feature)) p.push(`feature "${r.feature}" is not one of the existing features; use null`);
  for (const id of [...r.applies, ...r.conflicts.map((c) => c?.id)]) {
    if (!ids.has(id)) p.push(`unknown decision "${id}"`);
    if (seen.has(id)) p.push(`${id} is listed twice`);
    seen.add(id);
  }
  for (const c of r.conflicts) {
    for (const k of ['ticketSays', 'newRule', 'title', 'question', 'whyItMatters']) if (!isStr(c?.[k])) p.push(`${c?.id}: ${k} is missing`);
    if (isStr(c?.ticketSays) && !loose(redact(ticket)).includes(loose(c.ticketSays))) p.push(`${c.id}: ticketSays must be copied word for word from the ticket`);
  }
  return p;
};

export const checkVerdicts = (ids) => (r) => {
  if (!Array.isArray(r?.verdicts)) return ['"verdicts" must be an array'];
  return ids.filter((id) => !r.verdicts.some((v) => v?.id === id && ['X', 'Y', 'unclear'].includes(v.follows))).map((id) => `no valid verdict for ${id}`);
};
