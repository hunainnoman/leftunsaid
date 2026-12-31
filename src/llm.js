// Talks to models. Two kinds of "agent":
//   opus | sonnet | haiku | <any claude model id>   -> the local `claude` CLI
//   cmd:<shell command>                             -> any CLI that reads a prompt on stdin
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SYSTEM = 'You are one step in an automated pipeline. Follow the output format in the message exactly. Never mention account details, names or email addresses.';
const EMAIL = /[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/** Account details can leak into a model's context, so nothing it says is saved unredacted. */
export const redact = (s) => s.replace(EMAIL, 'redacted@example.com');

export function findClaude(env = process.env) {
  if (env.LEFTUNSAID_CLAUDE) return env.LEFTUNSAID_CLAUDE;
  const names = process.platform === 'win32' ? ['claude.exe', 'claude.cmd'] : ['claude'];
  const dirs = (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  for (const n of names) for (const d of dirs) {
    const f = path.join(d, n);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

function run(file, args, { input, timeoutMs, shell }) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd: os.tmpdir(), shell, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.stdin.on('error', () => {});
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) reject(new Error(`model call timed out after ${Math.round(timeoutMs / 1000)}s`));
      else resolve({ code, out, err });
    });
    child.stdin.end(input);
  });
}

async function callClaude(model, prompt, timeoutMs) {
  const exe = findClaude();
  if (!exe) throw new Error('the `claude` CLI was not found on PATH. Install Claude Code, or use --agents "cmd:<your cli>"');
  let args = ['-p', '--model', model, '--output-format', 'json', '--tools', '', '--strict-mcp-config',
    '--setting-sources', '', '--no-session-persistence', '--system-prompt', SYSTEM];
  const shell = /\.(cmd|bat)$/i.test(exe);
  if (shell) args = args.map((a) => `"${a}"`);
  const { code, out, err } = await run(shell ? `"${exe}"` : exe, args, { input: prompt, timeoutMs, shell });
  let r;
  try { r = JSON.parse(out); } catch { throw new Error(`claude exited ${code}: ${(err || out).trim().slice(0, 300)}`); }
  if (r.is_error || typeof r.result !== 'string') throw new Error(`claude: ${String(r.result ?? r.subtype).slice(0, 300)}`);
  return { text: r.result, costUsd: r.total_cost_usd ?? 0 };
}

async function callCommand(command, prompt, timeoutMs) {
  const { code, out, err } = await run(command, [], { input: `${SYSTEM}\n\n${prompt}`, timeoutMs, shell: true });
  if (code !== 0) throw new Error(`"${command}" exited ${code}: ${err.trim().slice(0, 300)}`);
  return { text: out, costUsd: 0 };
}

export function createClient({ cacheDir, timeoutMs = 600_000, concurrency = 6, transport } = {}) {
  const stats = { calls: 0, cached: 0, costUsd: 0 };
  let active = 0;
  const waiting = [];
  const acquire = () => (active < concurrency ? (active++, Promise.resolve()) : new Promise((r) => waiting.push(r)));
  const release = () => { const next = waiting.shift(); next ? next() : active--; };
  const send = transport ?? ((agent, prompt) => (agent.startsWith('cmd:')
    ? callCommand(agent.slice(4), prompt, timeoutMs) : callClaude(agent, prompt, timeoutMs)));

  /** `slot` separates identical prompts: two builders on one model must not share an answer. */
  async function ask(agent, prompt, slot = '') {
    const key = createHash('sha256').update(JSON.stringify([agent, slot, prompt])).digest('hex').slice(0, 24);
    const file = cacheDir && path.join(cacheDir, `${key}.txt`);
    if (file && fs.existsSync(file)) { stats.cached++; return fs.readFileSync(file, 'utf8'); }
    await acquire();
    try {
      let res;
      try { res = await send(agent, prompt, slot); } catch (e) {
        if (/not found on PATH/.test(e.message)) throw e;
        await new Promise((r) => setTimeout(r, transport ? 0 : 3000));
        res = await send(agent, prompt, slot);
      }
      stats.calls++; stats.costUsd += res.costUsd ?? 0;
      const text = redact(res.text);
      if (file) { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(file, text); }
      return text;
    } finally { release(); }
  }

  /** Ask for JSON; `validate` returns a list of problems. One corrective retry. */
  async function askJson(agent, prompt, validate, slot = '') {
    let problems, p = prompt;
    for (let i = 0; i < 3; i++) {
      const text = await ask(agent, p, `${slot}#${i}`);
      let value;
      try { value = extractJson(text); problems = validate(value); } catch (e) { problems = [e.message]; }
      if (!problems.length) return value;
      p = `${prompt}\n\nYour previous reply was rejected:\n- ${problems.slice(0, 12).join('\n- ')}\nReply again with the complete corrected JSON only.`;
    }
    throw new Error(`the model kept returning unusable JSON (${problems.slice(0, 3).join('; ')})`);
  }
  return { ask, askJson, stats };
}

export function extractJson(text) {
  const candidates = [text.trim()];
  const fence = text.match(/```(?:json)?\s*\n([\s\S]*)\n```/);
  if (fence) candidates.push(fence[1]);
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a >= 0 && b > a) candidates.push(text.slice(a, b + 1));
  for (const c of candidates) try { return JSON.parse(c); } catch { /* next */ }
  throw new Error('reply was not valid JSON');
}

export function extractCode(text) {
  const blocks = [...text.matchAll(/```(?:js|javascript|mjs)?[ \t]*\r?\n([\s\S]*?)\r?\n```/g)].map((m) => m[1]);
  const code = blocks.length ? blocks.sort((x, y) => y.length - x.length)[0] : text;
  return code.replace(/^\s*export\s+(default\s+)?(?=function|const|class|let)/gm, '').replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '').trim();
}
