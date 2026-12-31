import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CHILD = fileURLToPath(new URL('./sandbox-child.mjs', import.meta.url));

/** Run one version through every scenario in a separate process with no file or process access. */
export function runVersion(code, contract, scenarios, { timeoutMs = 30_000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath,
      ['--permission', `--allow-fs-read=${CHILD}`, '--max-old-space-size=256', '--no-warnings', CHILD],
      { env: {}, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '', err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.stdin.on('error', () => {});
    const fail = (message) => resolve({ loadError: message, traces: {} });
    child.on('error', (e) => { clearTimeout(timer); fail(e.message); });
    child.on('close', (code) => {
      clearTimeout(timer);
      try { resolve(JSON.parse(out)); } catch { fail(`sandbox stopped (exit ${code}) ${err.trim().split('\n').slice(0, 3).join(' ').slice(0, 240)}`); }
    });
    child.stdin.end(JSON.stringify({ code, scenarios, fixture: contract.fixture ?? {}, start: contract.start }));
  });
}
