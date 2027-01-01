import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createClient, extractCode, extractJson, redact } from '../src/llm.js';
import { analyse, execute, reviewSuspects } from '../src/pipeline.js';
import { buildLocks, checkLock, parseAnswers, suspectLocks, testFile, tightenedTicket } from '../src/lock.js';

const contract = {
  title: 'Cancel', start: '2030-01-01T00:00:00Z', fixture: {}, forcedAssumptions: [],
  actions: [{ name: 'cancel', description: '', input: {} }],
  queries: [{ name: 'status', description: '', input: {}, returns: { access: 'boolean', note: 'string' } }],
};
const build = (access) => `\`\`\`js\nexport function createSystem(){ let c=false; return { act(){ c=true; return {ok:true} }, query(){ return { access: !c || ${access}, note: 'x' } } } }\n\`\`\``;
const steps = [{ act: 'cancel', input: {} }, { query: 'status', input: {} }];
const reply = (agent, _p, slot) => {
  if (slot.startsWith('contract')) return JSON.stringify(contract);
  if (slot.startsWith('scenarios')) return JSON.stringify({ scenarios: [{ title: 'before', steps: [steps[1]] }, { title: 'bad', steps: [{ act: 'nope' }] }] });
  if (slot.startsWith('hunter')) return `Here:\n\`\`\`json\n${JSON.stringify({ scenarios: [{ title: 'after', steps }] })}\n\`\`\``;
  if (slot.startsWith('assumptions')) {
    const a = (title, scenario) => ({ title, question: 'Q?', whyItMatters: 'm', severity: 'low', current: { label: 'c', rule: 'Current.' }, alternative: { label: 'a', rule: title }, scenario });
    return JSON.stringify({ assumptions: [a('works', { title: 'fresh', steps: [steps[1]] }), a('no visible change', { title: 'fresh again', steps: [steps[1]] }), a('not unanimous', { title: 'x', steps }) ] });
  }
  if (slot === 'challenger0') return build('true').replace("!c || true", 'false');
  if (slot.startsWith('challenger')) return build('true');
  if (slot === 'explain#0') return JSON.stringify({ questions: [] });
  if (slot === 'explain#1') return JSON.stringify({
    questions: [{ title: 'Access end', question: 'When?', whyItMatters: 'm', severity: 'high', kind: 'ambiguity', primary: 'S1', splits: ['S1', 'S2'], options: { A: { label: 'keep', rule: 'Access stays.' }, B: { label: 'cut', rule: 'Access ends now.' } } }],
  });
  if (slot === 'V4') return '```js\nfunction createSystem( {\n```';
  return build(slot === 'V3' ? 'false' : 'true');
};
const fake = (opts = {}) => createClient({ transport: async (...a) => ({ text: reply(...a), costUsd: 0.01 }), ...opts });
const go = (client = fake()) => analyse({ ticket: 'Let users cancel', agents: ['a', 'a', 'b', 'b'], planner: 'p', client });

test('end to end: finds the split, repairs a broken build, rejects an incomplete explanation', async () => {
  const run = await go();
  assert.ok(run.versions.every((v) => !v.error), 'V4 is repaired');
  assert.deepEqual(run.scenarios.map((s) => s.source), ['planned', 'hunted', 'assumed', 'assumed', 'assumed'], 'the invalid scenario is dropped');
  assert.deepEqual(run.splits[0].groups.map((g) => g.versions), [['V1', 'V2', 'V4'], ['V3']]);
  assert.equal(run.questions[0].primary, 'S1');
});
test('a shared guess is only a question if a challenger proves it by running', async () => {
  const run = await go();
  const silent = run.questions.filter((q) => q.unanimous);
  assert.deepEqual(silent.map((q) => q.title), ['works']);
  assert.deepEqual(run.splits.find((s) => s.id === silent[0].primary).groups.map((g) => g.versions), [['V1', 'V2', 'V3', 'V4'], ['C1']]);
  assert.deepEqual(run.sharedAssumptions.length, 1, 'unproven, and still reported');
  const [lock] = buildLocks(run, parseAnswers(`${silent[0].id}=B`, run.questions));
  assert.deepEqual(lock.expect, [{ path: ['access'], value: false }]);
});
test('builders get the settled rules, with a clashing one as the ticket now has it', async () => {
  const seen = {};
  const decisions = ['Members only.', 'Starts at once, and is refunded.', 'Rooms close at 9.'].map((rule, i) => ({ id: `D${i + 1}`, feature: 'Cancel', title: `Rule ${i + 1}`, rule }));
  const client = createClient({ transport: async (agent, prompt, slot) => {
    seen[slot] = prompt;
    return { text: slot.startsWith('recall') ? JSON.stringify({ feature: 'Cancel', applies: ['D1'], conflicts: [{ id: 'D2', ticketSays: 'no refund', newRule: 'Starts at once, and is never refunded.', title: 't', question: 'q', whyItMatters: 'w' }] }) : reply(agent, prompt, slot) };
  } });
  const run = await analyse({ ticket: 'Let users cancel, no refund', decisions, agents: ['a', 'a', 'b', 'b'], planner: 'p', client });
  assert.match(seen.V1, /no refund\n\n## Decided earlier\n\n- \*\*Rule 1:\*\* Members only\.\n- \*\*Rule 2:\*\* Starts at once, and is never refunded\.\n/);
  assert.doesNotMatch(seen.V1, /is refunded|Rooms close/);
  assert.deepEqual([run.ticket, run.earlier.map((d) => d.rule)], ['Let users cancel, no refund', ['Members only.']]);
  assert.deepEqual([run.questions[0].earlier.rule, run.questions[0].options.B.rule], ['Starts at once, and is refunded.', 'Starts at once, and is never refunded.']);
});
test('a second identical run costs nothing', async () => {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'leftunsaid-'));
  await go(fake({ cacheDir }));
  const again = fake({ cacheDir });
  await go(again);
  assert.equal(again.stats.calls, 0);
  fs.rmSync(cacheDir, { recursive: true });
});
test('answers become a tighter ticket and checks that tell versions apart', async () => {
  const run = await go();
  const answers = parseAnswers('Q1=b', run.questions);
  assert.match(tightenedTicket(run, answers), /## Decisions[\s\S]*Access ends now\./);
  const locks = buildLocks(run, answers), [lock] = locks;
  assert.equal(locks.length, 2, 'a supporting split with the same camps is locked too');
  assert.deepEqual(lock.expect, [{ path: ['access'], value: false }], 'only the field that differed is locked');
  const traces = await execute(run.contract, run.versions, run.scenarios);
  assert.deepEqual(run.versions.map((v) => checkLock(lock, traces[v.id][lock.scenarioId], run.contract)), [false, false, true, false]);
});
test('the generated test file passes for the chosen version and fails for the others', async () => {
  const run = await go();
  const locks = buildLocks(run, parseAnswers('Q1=B', run.questions));
  const results = ['V3', 'V1'].map((id) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leftunsaid-'));
    fs.writeFileSync(path.join(dir, 'system.mjs'), `export ${run.versions.find((v) => v.id === id).code}`);
    const f = path.join(dir, 'decisions.test.mjs');
    fs.writeFileSync(f, testFile(run, locks));
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--test', f], { env, encoding: 'utf8' });
    fs.rmSync(dir, { recursive: true });
    return r.status;
  });
  assert.deepEqual(results, [0, 1]);
});
test('a check is updated only when all versions contradict it alike and a blind reviewer agrees', async () => {
  const run = await go();
  const [lock] = buildLocks(run, parseAnswers('Q1=B', run.questions));
  const traces = await execute(run.contract, run.versions, run.scenarios);
  const v = (...ids) => run.versions.filter((x) => ids.includes(x.id));
  assert.equal(suspectLocks([lock], v('V1', 'V3'), traces, run.contract).length, 0, 'versions differ, so it is a real failure');
  const s = suspectLocks([lock, lock], v('V1', 'V2'), traces, run.contract);
  assert.equal(s.length, 2);
  const judge = (...follows) => createClient({ transport: async () => ({ text: JSON.stringify({ verdicts: follows.map((f, i) => ({ id: `L${i + 1}`, follows: f, reason: 'r' })) }) }) });
  // Order is swapped for every second case: observed is Y first, then X.
  assert.deepEqual((await reviewSuspects(judge('Y', 'X'), 'p', 't', run.contract, s)).map((u) => u.index), [0, 1]);
  assert.deepEqual(await reviewSuspects(judge('X', 'Y'), 'p', 't', run.contract, s), []);
  assert.deepEqual(await reviewSuspects(judge('unclear', 'unclear'), 'p', 't', run.contract, s), []);
});
test('answer parsing', async () => {
  const { questions } = await go();
  assert.deepEqual(parseAnswers('Q1=After 7 days, or sooner', questions), { Q1: { custom: 'After 7 days, or sooner' } });
  assert.deepEqual(parseAnswers('Q1=skip', questions), {});
  assert.throws(() => parseAnswers('Q1=C', questions), /no option C/);
  assert.throws(() => parseAnswers('Q9=A', questions), /no question/);
});
test('model output is unpacked and emails are redacted', () => {
  assert.deepEqual(extractJson('Sure!\n{"a":1}\nDone'), { a: 1 });
  assert.equal(extractCode('x\n```js\nexport function createSystem(){}\n```'), 'function createSystem(){}');
  assert.equal(redact('from jo@corp.co.uk and a@example.com'), 'from redacted@example.com and a@example.com');
});
