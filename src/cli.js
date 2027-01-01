import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs, styleText } from 'node:util';
import { createClient, findClaude } from './llm.js';
import { analyse, buildVersions, execute, reviewSuspects } from './pipeline.js';
import { agreement, findSplits } from './compare.js';
import { buildLocks, checkLock, clientMessage, parseAnswers, suspectLocks, testFile, tightenedTicket } from './lock.js';
import { DECISIONS_FILE, readDecisions, save, undo } from './decisions.js';
import { renderReport } from './report.js';
import { summary } from './summary.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_AGENTS = 'opus,opus,sonnet,sonnet,haiku';
const c = (style, s) => (process.stdout.isTTY && !process.env.NO_COLOR ? styleText(style, s) : s);
const say = (s = '') => console.log(s && `  ${s}`);
const note = (s = '') => console.error(s && `  ${s}`);
const printJson = (run, dir) => console.log(JSON.stringify(summary(run, dir), null, 1));

const HELP = `
  leftunsaid: finds what a ticket left unsaid, before anyone builds it.
  Inside Claude Code, use /leftunsaid:check instead.

  leftunsaid <ticket.md | "text" | ->     analyse a ticket
  leftunsaid resolve <run> [--answers "Q1=A,Q2=B,Q3=your own rule"]
                                         tighten the ticket and write tests
  leftunsaid verify <run>                 rebuild from the tightened ticket and
                                         measure whether the versions now agree
  leftunsaid show <run>                  print a saved run again
  leftunsaid demo [name]                  open a recorded run, no AI needed
  leftunsaid doctor                       check your setup

  Options
    --agents <list>     who builds (default ${DEFAULT_AGENTS})
                        any Claude model, or cmd:<command reading stdin>
    --planner <agent>   who designs scenarios and writes questions (default opus)
    --out <dir>         where the run is saved (default .leftunsaid/<name>)
    --decisions <file>  where answers are kept for the next ticket
                        (default ${DECISIONS_FILE} in this folder)
    --no-save           resolve without adding the answers to that file
    --fail-on <level>   exit 1 on open questions at high|medium|low or above
    --answers-file <f>  answers as JSON: {"Q1":"A","Q2":"your own rule"}
    --json              print a short JSON summary (progress goes to stderr)
    --no-open           do not open the report
`;

const write = (dir, name, data) => { const f = path.join(dir, name); fs.writeFileSync(f, data); return f; };
const saveRun = (dir, run) => { write(dir, 'run.json', JSON.stringify(run, null, 1)); return write(dir, 'report.html', renderReport(run)); };

function loadRun(dir) {
  if (!dir) throw new Error('which run? Pass its folder, for example .leftunsaid/cancel-subscription');
  const f = fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory() ? path.join(dir, 'run.json') : dir;
  if (!fs.existsSync(f)) throw new Error(`no run found at ${dir}`);
  return { dir: path.dirname(f), run: JSON.parse(fs.readFileSync(f, 'utf8')) };
}

const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');

/** The run remembers its decisions file, so resolve finds the same one from any folder. */
function decisionsPath(o, dir, run) {
  if (o.decisions) return path.resolve(o.decisions);
  const known = run?.decisionsFile && path.resolve(dir, run.decisionsFile);
  return known && fs.existsSync(path.dirname(known)) ? known : path.resolve(DECISIONS_FILE);
}
const relativeTo = (dir, file) => path.relative(dir, file).replaceAll('\\', '/');

function openFile(file) {
  const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [file]] : process.platform === 'darwin' ? ['open', [file]] : ['xdg-open', [file]];
  try { const p = spawn(cmd, args, { detached: true, stdio: 'ignore' }); p.on('error', () => {}); p.unref(); } catch { /* the path is printed anyway */ }
}

const splitAgents = (s) => s.split(/,(?=\s*(?:cmd:|[\w.[\]-]+\s*(?:,|$)))/).map((x) => x.trim()).filter(Boolean);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'ticket';

function readTicket(arg) {
  if (arg === '-') return { text: fs.readFileSync(0, 'utf8'), name: 'ticket' };
  if (fs.existsSync(arg)) return { text: fs.readFileSync(arg, 'utf8'), name: slug(path.basename(arg, path.extname(arg))) };
  if (/\.(md|txt)$/i.test(arg) && !/\s/.test(arg)) throw new Error(`file not found: ${arg}`);
  return { text: arg, name: slug(arg) };
}

/** Never overwrite a run of a different ticket that happens to share a name. */
function chooseRunDir(out, name, ticket) {
  if (out) return path.resolve(out);
  const home = path.resolve('.leftunsaid');
  fs.mkdirSync(home, { recursive: true });
  if (!fs.existsSync(path.join(home, '.gitignore'))) fs.writeFileSync(path.join(home, '.gitignore'), '*\n');
  for (let n = 1; ; n++) {
    const dir = path.join(home, n === 1 ? name : `${name}-${n}`), mark = path.join(dir, 'ticket.md');
    if (!fs.existsSync(dir)) return dir;
    if (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === ticket) return dir;
  }
}

const pct = (a) => (a.ratio === null ? 'n/a' : `${Math.round(a.ratio * 100)}%`);

function printRun(run) {
  const asks = run.questions.filter((q) => q.kind === 'ambiguity' && !q.earlier), clashes = run.questions.filter((q) => q.earlier);
  const bugs = run.questions.length - asks.length - clashes.length;
  const earlier = run.earlier ?? [];
  if (earlier.length) {
    say();
    say(c('bold', `${earlier.length} earlier decision${earlier.length === 1 ? '' : 's'} already settled part of this ticket`));
    for (const d of earlier) say(c('dim', `    ${d.title || d.rule}  (${d.feature})`));
  }
  if (clashes.length) {
    say();
    say(c('bold', `${clashes.length} earlier decision${clashes.length === 1 ? ' conflicts' : 's conflict'} with this ticket`));
    for (const q of clashes) {
      say();
      say(`${c('bold', q.id)}  ${q.question}`);
      say(c('dim', `    The ticket says: "${q.earlier.ticketSays}"`));
      for (const [k, x] of Object.entries(q.options)) say(`    ${k}  ${x.label}: ${x.rule}`);
    }
  }
  say();
  say(c('bold', `${run.versions.filter((v) => !v.error).length} working versions. ${asks.length} thing${asks.length === 1 ? '' : 's'} the ticket never decided.`));
  const silent = asks.filter((q) => q.unanimous).length;
  say(c('dim', `They disagreed on ${asks.length - silent}. On the other ${silent} they all made the same guess (○ is the alternative, built to prove it matters).`));
  for (const q of asks) {
    const split = run.splits.find((s) => s.id === q.primary);
    say();
    say(`${c('bold', q.id)}  ${q.question}  ${c(q.severity === 'high' ? 'red' : 'dim', q.severity)}`);
    for (const g of split.groups) say(`    ${g.key}  ${(split.unanimous && g.key === 'B' ? '○' : '●'.repeat(g.versions.length)).padEnd(run.versions.length)}  ${q.options[g.key].label}`);
  }
  say();
  if (bugs) say(c('dim', `${bugs} other split${bugs === 1 ? ' was' : 's were'} judged a coding mistake, not a gap in the ticket.`));
}

async function analyseCommand(arg, o) {
  const { text, name } = readTicket(arg);
  if (!text.trim()) throw new Error('the ticket is empty');
  const agents = splitAgents(o.agents ?? DEFAULT_AGENTS);
  if (agents.length < 2) throw new Error('at least 2 agents are needed to disagree');
  const dir = chooseRunDir(o.out, name, text);
  // Checking the same ticket again starts from the decisions it started from before, not from its own answers.
  const before = readText(path.join(dir, 'ticket.md')) === text && fs.existsSync(path.join(dir, 'run.json')) ? loadRun(dir).run.saved : undefined;
  const decisionsFile = decisionsPath(o);
  const decisions = readDecisions(undo(readText(decisionsFile), before));
  fs.mkdirSync(dir, { recursive: true });
  write(dir, 'ticket.md', text);
  const client = createClient({ cacheDir: path.join(dir, 'cache') });
  const log = o.json ? note : say;
  const t0 = Date.now();
  log();
  const run = await analyse({
    ticket: text, decisions, agents, planner: o.planner ?? 'opus', client,
    onEvent: (e) => {
      if (e.type === 'stage') log(`${c('cyan', '›')} ${e.name}`);
      if (e.type === 'build:done') log(`    ${e.id} ${c('dim', e.agent)} ${e.error ? c('red', `failed: ${e.error.slice(0, 120)}`) : 'works'}`);
    },
  });
  run.decisionsFile = relativeTo(dir, decisionsFile);
  if (before) run.saved = before;
  run.stats = { ...client.stats, seconds: Math.round((Date.now() - t0) / 1000) };
  for (const v of run.versions) if (v.code) { fs.mkdirSync(path.join(dir, 'versions'), { recursive: true }); write(path.join(dir, 'versions'), `${v.id}.js`, `${v.code}\n`); }
  write(dir, 'questions-for-client.txt', clientMessage(run));
  const report = saveRun(dir, run);
  if (o.json) printJson(run, dir);
  else {
    printRun(run);
    say(`Report   ${report}`);
    say(`Decide   leftunsaid resolve "${path.relative(process.cwd(), dir) || '.'}"`);
    say(c('dim', `${client.stats.calls} AI calls, ${client.stats.cached} reused, ${run.stats.seconds}s, about $${client.stats.costUsd.toFixed(2)} at API list prices`));
    say();
    if (o.open) openFile(report);
  }
  if (!o['fail-on']) return 0;
  const levels = ['low', 'medium', 'high'];
  return run.questions.some((q) => q.kind === 'ambiguity' && levels.indexOf(q.severity) >= levels.indexOf(o['fail-on'])) ? 1 : 0;
}

async function resolveCommand(target, o) {
  const { dir, run } = loadRun(target);
  let answers;
  if (o['answers-file']) {
    let given;
    try { given = JSON.parse(fs.readFileSync(o['answers-file'], 'utf8')); } catch (e) { throw new Error(`could not read the answers file: ${e.message}`); }
    if (given === null || typeof given !== 'object' || Array.isArray(given)) throw new Error('the answers file must hold an object like {"Q1":"A"}');
    answers = parseAnswers(given, run.questions);
  } else if (o.answers) answers = parseAnswers(o.answers, run.questions);
  else {
    if (!process.stdin.isTTY) throw new Error('pass --answers "Q1=A,Q2=B" when not in a terminal');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const raw = {};
    for (const q of run.questions.filter((x) => x.kind === 'ambiguity')) {
      say(); say(c('bold', q.question)); say(c('dim', q.whyItMatters));
      for (const [k, op] of Object.entries(q.options)) say(`  ${c('cyan', k)}  ${op.rule}`);
      for (;;) {
        raw[q.id] = await rl.question('  Letter, your own rule, or Enter to skip: ');
        try { parseAnswers({ [q.id]: raw[q.id] }, run.questions); break; } catch (e) { say(e.message); }
      }
    }
    rl.close();
    answers = parseAnswers(raw, run.questions);
  }
  if (!Object.keys(answers).length) throw new Error('no answers given, nothing to do');
  const locks = buildLocks(run, answers);
  run.answers = answers;
  delete run.verification;
  const decisionsFile = decisionsPath(o, dir, run);
  if (o.save) {
    const result = save(readText(decisionsFile), run, answers);
    if (result.saved.added.length || result.saved.replaced.length || run.saved) fs.writeFileSync(decisionsFile, result.text);
    run.saved = result.saved;
    run.decisionsFile = relativeTo(dir, decisionsFile);
  }
  const ticketFile = write(dir, 'ticket.tightened.md', tightenedTicket(run, answers));
  const testsFile = write(dir, 'decisions.test.mjs', testFile(run, locks));
  saveRun(dir, run);
  if (o.json) { printJson(run, dir); return 0; }
  const working = run.versions.filter((v) => !v.error);
  const kept = run.questions.filter((q) => q.earlier && answers[q.id]?.choice === 'A').map((q) => q.id);
  const unseen = kept.length || Object.values(answers).some((a) => a.custom);
  const survivors = unseen ? [] : working.filter((v) => locks.every((l) => checkLock(l, run.traces[v.id][l.scenarioId], run.contract)));
  const custom = Object.entries(answers).filter(([, a]) => a.custom).map(([id]) => id);
  say();
  say(`${c('bold', String(Object.keys(answers).length))} answers locked in with ${locks.length} checks.`);
  say(survivors.length ? `${survivors.map((v) => v.id).join(', ')} already match${survivors.length === 1 ? 'es' : ''} everything you chose.` : `None of the ${working.length} versions guessed everything you wanted.`);
  if (custom.length) say(c('yellow', `${custom.join(', ')}: your own wording is in the ticket, but no version behaved that way, so there is no recorded result to test against.`));
  if (kept.length) say(c('yellow', `${kept.join(', ')}: the earlier decision stands. The versions followed the ticket instead, so run verify to see it applied.`));
  say(`Ticket   ${ticketFile}`);
  say(`Tests    ${testsFile}`);
  if (o.save) say(`Saved    ${decisionsFile} (read before the next ticket, so commit it)`);
  say(`Prove it leftunsaid verify "${target}"`);
  if (locks.length) say(c('dim', 'Answers can affect each other. verify also finds and updates any test this makes out of date.'));
  say();
  return 0;
}

async function verifyCommand(target, o) {
  const { dir, run } = loadRun(target);
  if (!run.answers) throw new Error('answer the questions first with: leftunsaid resolve');
  const client = createClient({ cacheDir: path.join(dir, 'cache') });
  const ticket = tightenedTicket(run, run.answers);
  const agents = run.versions.map((v) => v.agent);
  const log = o.json ? note : say;
  log(); log(`${c('cyan', '›')} Rebuilding ${agents.length} versions from the tightened ticket`);
  const versions = await buildVersions(client, ticket, run.contract, agents, { slot: 'verify:', onEvent: (e) => e.type === 'build:done' && log(`    ${e.id} ${c('dim', e.agent)} ${e.error ? 'failed' : 'works'}`) });
  const ok = versions.filter((v) => !v.error);
  if (ok.length < 2) throw new Error('fewer than 2 versions could be rebuilt');
  const traces = await execute(run.contract, ok, run.scenarios);
  const after = findSplits(run.contract, run.scenarios, traces);
  const all = buildLocks(run, run.answers);
  const updated = await reviewSuspects(client, run.planner, ticket, run.contract, suspectLocks(all, ok, traces, run.contract));
  // Updated checks take their result from the rebuilt versions, so scoring them would be circular.
  const locks = all.filter((_, i) => !updated.some((u) => u.index === i));
  write(dir, 'decisions.test.mjs', testFile(run, all.map((l, i) => { const u = updated.find((x) => x.index === i); return u ? { ...l, expect: u.now } : l; })));
  const score = (vs, tr) => vs.reduce((n, v) => n + locks.filter((l) => checkLock(l, tr[v.id][l.scenarioId], run.contract)).length, 0);
  const before = run.versions.filter((v) => !v.error);
  run.verification = {
    versions, agreementBefore: agreement(run.matrix), agreement: after.agreement, matrix: after.matrix, splits: after.splits, updated,
    locks: { before: [score(before, run.traces), before.length * locks.length], after: [score(ok, traces), ok.length * locks.length] },
  };
  const report = saveRun(dir, run);
  if (o.json) { printJson(run, dir); return 0; }
  const v = run.verification, r = ([a, b]) => (b ? `${Math.round((a / b) * 100)}%` : 'n/a');
  say();
  say(c('bold', 'Same scenarios, same models, tighter ticket'));
  say(`Identical behaviour      ${pct(v.agreementBefore).padStart(4)}  →  ${pct(v.agreement)}`);
  say(`Matches your decisions   ${r(v.locks.before).padStart(4)}  →  ${r(v.locks.after)}`);
  if (updated.length) say(c('dim', `${updated.length} of ${all.length} checks were out of date because another answer changed the result. They were updated and left out of the score.`));
  say(`Report   ${report}`); say();
  if (o.open) openFile(report);
  return 0;
}

function showCommand(target, o) {
  const { dir, run } = loadRun(target);
  if (o.json) printJson(run, dir);
  else { printRun(run); say(`Report   ${path.join(dir, 'report.html')}`); say(); }
  return 0;
}

function demoCommand(name, o) {
  const base = path.join(ROOT, 'examples', 'runs');
  const names = fs.existsSync(base) ? fs.readdirSync(base).sort() : [];
  const pickName = name ?? names[0];
  if (!names.includes(pickName)) throw new Error(`no demo "${pickName}". Available: ${names.join(', ')}`);
  const { dir, run } = loadRun(path.join(base, pickName));
  say(); say(c('dim', `Recorded run from ${run.createdAt.slice(0, 10)}. No AI is being called.`));
  printRun(run);
  const report = path.join(dir, 'report.html');
  say(`Report   ${report}`);
  if (names.length > 1) say(c('dim', `More: ${names.filter((n) => n !== pickName).map((n) => `leftunsaid demo ${n}`).join('  |  ')}`));
  say();
  if (o.open) openFile(report);
  return 0;
}

async function doctorCommand() {
  const { runVersion } = await import('./sandbox.js');
  const claude = findClaude();
  const r = await runVersion('function createSystem(){return{act(){return{ok:true}},query(){return{}}}}', { start: '2030-01-01T00:00:00Z' }, [{ id: 'a', steps: [{ act: 'x' }] }]);
  const sandbox = r.traces?.a?.[0]?.ok === true;
  say();
  say(`Node      ${process.version}`);
  say(`Sandbox   ${sandbox ? 'works' : `broken: ${r.loadError}`}`);
  say(`Claude    ${claude ?? 'not found (install Claude Code, or use --agents "cmd:...")'}`);
  say();
  return sandbox && claude ? 0 : 1;
}

export async function main(argv) {
  const { values: o, positionals } = parseArgs({
    args: argv, allowPositionals: true, allowNegative: true,
    options: {
      agents: { type: 'string' }, planner: { type: 'string' }, out: { type: 'string' }, answers: { type: 'string' }, 'answers-file': { type: 'string' },
      decisions: { type: 'string' }, save: { type: 'boolean', default: true },
      'fail-on': { type: 'string' }, json: { type: 'boolean' }, open: { type: 'boolean', default: true },
      help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (o['fail-on'] && !['low', 'medium', 'high'].includes(o['fail-on'])) throw new Error('--fail-on must be low, medium or high');
  if (o.json || process.env.CI || !process.stdout.isTTY) o.open = false;
  if (o.version) { console.log(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version); return 0; }
  const [cmd, arg] = positionals;
  if (o.help || !cmd) { console.log(HELP); return cmd || o.help ? 0 : 1; }
  if (cmd === 'resolve') return resolveCommand(arg, o);
  if (cmd === 'verify') return verifyCommand(arg, o);
  if (cmd === 'show') return showCommand(arg, o);
  if (cmd === 'demo') return demoCommand(arg, o);
  if (cmd === 'doctor') return doctorCommand();
  if (positionals.length > 1) throw new Error('put the ticket text in quotes');
  return analyseCommand(cmd, o);
}
