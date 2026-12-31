import test from 'node:test';
import assert from 'node:assert/strict';
import { runVersion } from '../src/sandbox.js';

const contract = { start: '2030-01-10T09:00:00.000Z', fixture: { n: 1 } };
const go = async (body, steps = [{ query: 'q' }]) => {
  const r = await runVersion(`function createSystem({fixture, now}){ ${body} }`, contract, [{ id: 'a', steps }]);
  return r.traces.a ?? r;
};

test('the clock is simulated, and Date agrees with it', async () => {
  const t = await go('return { act(){return{ok:true}}, query(){ return { a: now(), b: Date.now(), c: new Date().toISOString() } } }', [{ advance: { days: 40, hours: 1 } }, { query: 'q' }]);
  assert.equal(t[1].value.c, '2030-02-19T10:00:00.000Z');
  assert.equal(t[1].value.a, t[1].value.b);
});
test('scenarios never share state', async () => {
  const r = await runVersion('let n = 0; function createSystem(){ return { act(){return{ok:true}}, query(){ return ++n } } }', contract, [{ id: 'a', steps: [{ query: 'q' }] }, { id: 'b', steps: [{ query: 'q' }] }]);
  assert.equal(r.traces.b[0].value, 1);
});
test('generated code cannot reach node, even through constructors', async () => {
  for (const attempt of ['process.version', 'require("fs")', 'fetch("http://localhost")', 'this.constructor.constructor("return process")().version',
    'now.constructor("return process")().version', 'fixture.constructor.constructor("return process")().version', 'globalThis.constructor.constructor("return process")().version']) {
    const t = await go(`return { act(){}, query(){ return ${attempt} } }`);
    assert.equal(t[0].kind, 'error', attempt);
  }
});
test('an endless loop is stopped and reported', async () => {
  const t = await go('return { act(){}, query(){ for(;;); } }');
  assert.match(t[0].message, /timed out/);
});
test('syntax errors and bad return values are reported, not thrown', async () => {
  assert.ok((await runVersion('function createSystem( {', contract, [])).loadError);
  assert.match((await go('return { act(){ return 5 }, query(){} }', [{ act: 'x' }]))[0].message, /act\(\) must return/);
});
