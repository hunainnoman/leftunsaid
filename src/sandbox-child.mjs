// Runs inside a locked-down Node process. Reads one job on stdin, writes traces on stdout.
// Only strings cross into the VM context, so generated code never holds a host object.
import vm from 'node:vm';

const PRELUDE = `
'use strict';
var __now = 0;
(function () {
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(__now); }
    static now() { return __now; }
  }
  globalThis.Date = FakeDate;
  let s = 42;
  Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
})();`;

const HARNESS = `
(function (json) {
  const { scenario, fixture, start } = JSON.parse(json);
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const msg = (e) => String((e && e.message) || e).slice(0, 200);
  __now = Date.parse(start);
  const trace = [];
  let sys;
  try { sys = createSystem({ fixture: clone(fixture), now: () => __now }); }
  catch (e) { return JSON.stringify([{ kind: 'error', at: 'createSystem', message: msg(e) }]); }
  for (const step of scenario.steps) {
    try {
      if (step.advance) {
        const a = step.advance;
        __now += ((a.days || 0) * 86400 + (a.hours || 0) * 3600 + (a.minutes || 0) * 60 + (a.seconds || 0)) * 1000;
        trace.push({ kind: 'advance', time: new Date(__now).toISOString() });
      } else if (step.act) {
        const r = sys.act(step.act, clone(step.input || {}));
        if (!r || typeof r.ok !== 'boolean') throw new Error('act() must return { ok: boolean }');
        trace.push({ kind: 'act', ok: r.ok, reason: r.reason == null ? null : String(r.reason).slice(0, 200) });
      } else {
        trace.push({ kind: 'query', value: clone(sys.query(step.query, clone(step.input || {}))) });
      }
    } catch (e) { trace.push({ kind: 'error', at: step.act || step.query || 'advance', message: msg(e) }); break; }
  }
  return JSON.stringify(trace);
})`;

let raw = '';
process.stdin.setEncoding('utf8').on('data', (d) => { raw += d; }).on('end', () => {
  const { code, scenarios, fixture, start } = JSON.parse(raw);
  const out = {};
  let loadError = null;
  let script;
  try { script = new vm.Script(`${code}\n;if (typeof createSystem !== 'function') throw new Error('createSystem is not defined');`, { filename: 'version.js' }); }
  catch (e) { loadError = String(e?.message ?? e); }
  for (const scenario of loadError ? [] : scenarios) {
    try {
      const ctx = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate' });
      vm.runInContext(PRELUDE, ctx);
      script.runInContext(ctx, { timeout: 1000 });
      const job = JSON.stringify(JSON.stringify({ scenario, fixture, start }));
      out[scenario.id] = JSON.parse(vm.runInContext(`${HARNESS}(${job})`, ctx, { timeout: 1000 }));
    } catch (e) { out[scenario.id] = [{ kind: 'error', at: 'load', message: String(e?.message ?? e).slice(0, 200) }]; }
  }
  process.stdout.write(JSON.stringify({ loadError, traces: out }));
});
