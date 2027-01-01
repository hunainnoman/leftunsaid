// Drives the real command as a user or Claude Code would, with a stand-in for the AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BIN = path.join(ROOT, 'bin', 'leftunsaid.js');
const AI = `cmd:node "${path.join(ROOT, 'test', 'fixtures', 'fake-ai.mjs')}"`;
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

function sh(cwd, args, { input = '' } = {}) {
  return new Promise((resolve) => {
    const env = { ...process.env, NO_COLOR: '1' }; delete env.NODE_TEST_CONTEXT;
    const p = spawn(process.execPath, args, { cwd, env });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => resolve({ code, out, err })); p.stdin.end(input);
  });
}
const cli = (cwd, ...args) => sh(cwd, [BIN, ...args]);
const withAi = (...modes) => ['--planner', AI, '--agents', modes.map((m) => `${AI} ${m}`).join(',')];
function workspace(t) {
  // The real path: on macOS the temp folder is a link, and the command reports where files really are.
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'left unsaid ')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'ticket.md'), '# Cancel\n\nCustomers can cancel.\n');
  return dir;
}

test('ticket to questions to decisions to proof', async (t) => {
  const cwd = workspace(t);
  const first = await cli(cwd, 'ticket.md', '--json', ...withAi('keeps', 'keeps', 'cuts'));
  assert.equal(first.code, 0, first.err);
  const s = JSON.parse(first.out);
  assert.deepEqual(s.questions.map((q) => [q.id, q.severity, q.sameGuess, q.options.map((o) => o.chosenBy)]), [['Q1', 'high', true, [3, 0]], ['Q2', 'medium', false, [2, 1]]]);
  assert.equal(read(cwd, '.leftunsaid', '.gitignore'), '*\n');
  assert.doesNotMatch(read(s.run, 'run.json'), /someone@corp/, 'emails never reach disk');

  const html = read(s.report);
  assert.equal(html.match(/<\/script>/g).length, 1, 'text from a model cannot close the script');
  assert.doesNotMatch(html, /<title>[^<]*<b>/);
  assert.doesNotMatch(html, /(src|href)="https?:/, 'the report loads nothing from the network');
  new vm.Script(html.match(/<script>([\s\S]*)<\/script>/)[1]);

  const answers = path.join(s.run, 'answers.json');
  fs.writeFileSync(answers, '{"Q1":"B","Q2":"B"}');
  const second = await cli(cwd, 'resolve', s.run, '--answers-file', answers, '--json');
  assert.equal(second.code, 0, second.err);
  assert.match(read(JSON.parse(second.out).ticket), /Customers can cancel\.\n\n## Decisions[\s\S]*refunds 500[\s\S]*ends at once/);

  const third = await cli(cwd, 'verify', s.run, '--json');
  assert.equal(third.code, 0, third.err);
  const v = JSON.parse(third.out).verification;
  assert.equal(v.sameBehaviour.after, 1);
  assert.deepEqual([v.decisionsFollowed.before < 0.5, v.decisionsFollowed.after], [true, 1]);

  const saved = JSON.parse(read(s.run, 'run.json'));
  const run = async (code) => { fs.writeFileSync(path.join(s.run, 'system.mjs'), `${code}\nexport { createSystem };`); return (await sh(s.run, ['--test', 'decisions.test.mjs'])).code; };
  assert.equal(await run(saved.verification.versions[0].code), 0, 'tests pass on a version built from the tightened ticket');
  assert.equal(await run(saved.versions[0].code), 1, 'and fail on one built from the original');

  const shown = await cli(cwd, 'show', s.run);
  assert.match(shown.out, /2 things the ticket never decided/);
});

test('the next ticket starts from the answers, and only a clash is asked', async (t) => {
  const cwd = workspace(t), ai = withAi('keeps', 'keeps', 'cuts'), file = path.join(cwd, 'leftunsaid.decisions.md');
  const json = async (...args) => { const r = await cli(cwd, ...args, '--json'); assert.equal(r.code, 0, r.err); return JSON.parse(r.out); };
  const first = await json('ticket.md', ...ai);
  assert.deepEqual(first.earlierDecisions, []);
  await json('resolve', first.run, '--answers', 'Q1=B,Q2=B', '--no-save');
  assert.equal(fs.existsSync(file), false, '--no-save leaves the project alone');
  assert.equal((await json('resolve', first.run, '--answers', 'Q1=B,Q2=B')).savedTo, file);
  const saved = read(file);
  assert.match(saved, /## Cancel[\s\S]*- \*\*Refund on cancelling:\*\* Cancelling refunds 500\.\n- \*\*Access after cancelling:\*\* Access ends at once\./);
  assert.match((await cli(cwd, 'ticket.md', ...ai)).out, /0 AI calls/, 'checking the same ticket again does not start from its own answers');
  await json('resolve', first.run, '--answers', 'Q1=B,Q2=B');
  assert.equal(read(file), saved, 'and answering again does not add the rules twice');

  fs.writeFileSync(path.join(cwd, 'next.md'), 'Cancelling from the app. Give no refund.');
  const next = await json('next.md', ...ai);
  assert.deepEqual(next.earlierDecisions.map((d) => d.rule), ['Access ends at once.']);
  assert.deepEqual(next.questions.map((q) => [q.id, q.conflictsWith?.rule, q.options.map((o) => o.key)]), [['Q1', 'Cancelling refunds 500.', ['A', 'B']]], 'access is settled, so only the clash is left');
  new vm.Script(read(next.report).match(/<script>([\s\S]*)<\/script>/)[1]);
  assert.match((await cli(cwd, 'show', next.run)).out, /1 earlier decision conflicts[\s\S]*The ticket says: "give {2}no refund"/);
  assert.equal((await cli(cwd, 'next.md', ...ai, '--fail-on', 'high')).code, 1, 'an open clash stops a pipeline');

  const keep = await json('resolve', next.run, '--answers', 'Q1=A');
  assert.equal(read(file), saved, 'keeping the decision changes nothing');
  assert.match(read(keep.ticket), /## Decided earlier[\s\S]*Access ends at once[\s\S]*## Decisions[\s\S]*Cancelling refunds 500\. This overrides/);
  const proof = (await json('verify', next.run)).verification;
  assert.equal(proof.sameBehaviour.after, 1);

  await json('resolve', next.run, '--answers', 'Q1=B');
  assert.equal(read(file), saved.replace('Cancelling refunds 500.', 'Cancelling never refunds.'), 'changing it rewrites that one line');
  await json('resolve', next.run, '--answers', 'Q1=A');
  assert.equal(read(file), saved, 'and can be taken back');
});

test('a broken builder is left out, and too few builders is a clear error', async (t) => {
  const cwd = workspace(t);
  const [ok, bad] = await Promise.all([
    cli(cwd, 'ticket.md', '--out', 'a', '--json', ...withAi('keeps', 'cuts', 'broken')),
    cli(cwd, 'ticket.md', '--out', 'b', ...withAi('keeps', 'broken')),
  ]);
  assert.equal(ok.code, 0, ok.err);
  assert.equal(JSON.parse(ok.out).versions.filter((v) => v.error).length, 1);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /only 1 version\(s\) could be built/);
});

test('an AI that fails reports its own message', async (t) => {
  const cwd = workspace(t);
  const r = await cli(cwd, 'ticket.md', '--planner', `${AI} fails`, '--agents', `${AI},${AI}`);
  assert.equal(r.code, 2);
  assert.match(r.err, /quota exceeded/);
});

test('--fail-on guards a pipeline, reruns are cached, and other tickets are not overwritten', async (t) => {
  const cwd = workspace(t);
  const run = (...a) => cli(cwd, 'ticket.md', ...a, ...withAi('keeps', 'cuts'));
  assert.equal((await run('--fail-on', 'high')).code, 1);
  assert.match((await run()).out, /0 AI calls/);
  fs.writeFileSync(path.join(cwd, 'ticket.md'), 'Another ticket');
  assert.equal(path.basename(JSON.parse((await run('--json')).out).run), 'ticket-2');
});

test('mistakes get short, useful errors', async (t) => {
  const cwd = workspace(t);
  fs.writeFileSync(path.join(cwd, 'bad.json'), '[1]');
  const demo = path.join(ROOT, 'examples', 'runs', 'cancel-subscription');
  const cases = [
    [['missing.md'], /file not found/], [['resolve'], /which run/], [['verify', 'nowhere'], /no run found/],
    [['some', 'loose', 'words'], /in quotes/], [['ticket.md', '--agents', 'opus'], /at least 2/], [['ticket.md', '--fail-on', 'x'], /--fail-on must be/],
    [['resolve', demo, '--answers', 'Q99=A'], /no question "Q99"/], [['resolve', demo, '--answers-file', 'bad.json'], /must hold an object/], [['--nope'], /nope/],
  ];
  const results = await Promise.all(cases.map(([args]) => cli(cwd, ...args)));
  results.forEach((r, i) => { assert.equal(r.code, 2, cases[i][0].join(' ')); assert.match(r.err, cases[i][1]); assert.doesNotMatch(r.err, /\n\s+at /); });
});

test('every recorded demo opens', async () => {
  for (const name of fs.readdirSync(path.join(ROOT, 'examples', 'runs'))) {
    const r = await cli(ROOT, 'demo', name);
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /No AI is being called/);
  }
});

test('the Claude Code plugin matches the command it drives', async () => {
  const [pkg, plugin, market] = ['package.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'].map((f) => JSON.parse(read(ROOT, f)));
  assert.equal(plugin.version, pkg.version);
  assert.equal(plugin.name, market.plugins[0].name);
  const help = (await cli(ROOT, '--help')).out;
  const names = fs.readdirSync(path.join(ROOT, 'skills'));
  for (const name of names) {
    const skill = read(ROOT, 'skills', name, 'SKILL.md');
    assert.match(skill, new RegExp(`^---\\r?\\nname: ${name}\\r?\\n`));
    for (const shell of ['Bash', 'PowerShell']) assert.ok(skill.includes(`${shell}(node "\${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js" *)`), `${shell} is approved, so Windows works too`);
    for (const flag of new Set(skill.match(/--[a-z][a-z-]+/g))) assert.ok(help.includes(flag), `${flag} is documented`);
    for (const [, cmd] of skill.matchAll(/`leftunsaid (resolve|verify|show)/g)) assert.ok(help.includes(`leftunsaid ${cmd}`));
    for (const [, other] of skill.matchAll(/leftunsaid:([a-z]+)/g)) assert.ok(names.includes(other), `skill ${other} exists`);
  }
});
