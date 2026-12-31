import test from 'node:test';
import assert from 'node:assert/strict';
import { differingPaths, findSplits, normalize } from '../src/compare.js';

const contract = { start: '2030-01-01T00:00:00Z', fixture: {}, actions: [{ name: 'a', input: {} }], queries: [{ name: 'q', input: {}, returns: { x: 'integer', y: 'integer' } }] };
const sc = [{ id: 'T1', title: 't', steps: [{ query: 'q' }, { query: 'q' }] }];
const tr = (...vals) => ({ T1: vals.map((value) => ({ kind: 'query', value })) });

test('normalize ignores undeclared fields, key order and date formatting', () => {
  assert.deepEqual(normalize({ b: '2030-01-01T00:00:00Z', a: 0.1 + 0.2, extra: 1 }, { a: 'n', b: 's' }), { a: 0.3, b: '2030-01-01T00:00:00.000Z' });
  assert.deepEqual(normalize([{ a: 1, z: 2 }], [{ a: 'n' }]), [{ a: 1 }]);
  assert.deepEqual(normalize({}, { a: 'n' }), { a: null });
});
test('a second split inside one camp is found', () => {
  const r = findSplits(contract, sc, { V1: tr({ x: 1, y: 1 }, { x: 1, y: 1 }), V2: tr({ x: 1, y: 1 }, { x: 1, y: 2 }), V3: tr({ x: 2, y: 1 }, { x: 9, y: 9 }) });
  assert.equal(r.splits.length, 2);
  assert.deepEqual(r.splits[0].groups.map((g) => g.versions), [['V1', 'V2'], ['V3']]);
  assert.deepEqual(r.splits[0].differsAt, [['x']]);
  assert.deepEqual(r.splits[1].differsAt, [['y']]);
  assert.equal(r.agreement.same, 0);
});
test('a crash is a defect, never a disagreement', () => {
  const r = findSplits(contract, sc, { V1: tr({ x: 1 }, { x: 1 }), V2: tr({ x: 1 }, { x: 1 }), V3: { T1: [{ kind: 'error', at: 'q', message: 'boom' }] } });
  assert.equal(r.splits.length, 0);
  assert.equal(r.crashes[0].version, 'V3');
  assert.equal(r.agreement.ratio, 1);
});
test('different refusal wording is not a disagreement', () => {
  const s = [{ id: 'T1', steps: [{ act: 'a' }] }];
  const t = (reason) => ({ T1: [{ kind: 'act', ok: false, reason }] });
  assert.equal(findSplits(contract, s, { V1: t('no'), V2: t('nope') }).splits.length, 0);
});
test('differingPaths handles nested values and unequal lists', () => {
  assert.deepEqual(differingPaths([{ a: [{ b: 1 }] }, { a: [{ b: 2 }] }]), [['a', 0, 'b']]);
  assert.deepEqual(differingPaths([{ a: [] }, { a: [1] }]), [['a']]);
  assert.deepEqual(differingPaths([1, 2]), [[]]);
});
