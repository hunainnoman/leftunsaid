import test from 'node:test';
import assert from 'node:assert/strict';
import { readDecisions, save, undo } from '../src/decisions.js';
import { checkRecall } from '../src/validate.js';

const q = (id, title, rule, more = {}) => ({ id, title, options: { A: { rule }, B: { rule: `Not: ${rule}` } }, ...more });
const run = (over = {}) => ({ contract: { title: 'Billing' }, questions: [q('Q1', 'Refund:', 'Refund at once.'), q('Q2', 'When *access* ends', 'Access ends now.')], ...over });
const A = { choice: 'A' }, B = { choice: 'B' };

test('a file people have edited by hand is still understood', () => {
  const text = '\uFEFF# Ours\r\n\r\nSome text.\r\n- Loose rule\r\n\r\n## C# billing ##\r\n\r\n* **Refund:** Pay back\r\n  within 3 days.\r\n- No title here\r\n\r\n```\r\n- not a rule\r\n```\r\n### Rooms\r\n1. not a rule\r\n-\r\n- **Limit**: 2 hours\r\n';
  assert.deepEqual(readDecisions(text), [
    { id: 'D1', feature: 'General', title: '', rule: 'Loose rule' },
    { id: 'D2', feature: 'C# billing', title: 'Refund', rule: 'Pay back within 3 days.' },
    { id: 'D3', feature: 'C# billing', title: '', rule: 'No title here' },
    { id: 'D4', feature: 'Rooms', title: 'Limit', rule: '2 hours' },
  ]);
  assert.deepEqual(readDecisions(''), []);
});

test('answers go under their feature, and everything else in the file stays as it was', () => {
  const text = '# Ours\r\n\r\n## billing\r\n\r\n- **Tax:** Included.\r\n\r\nA note.\r\n\r\n## Rooms\r\n\r\n- Two hours at most.\r\n';
  const one = save(text, run(), { Q1: A, Q2: { custom: 'After\n7 days' } });
  assert.equal(one.text, text.replace('Included.\r\n', 'Included.\r\n- **Refund:** Refund at once.\r\n- **When access ends:** After 7 days\r\n'));
  const two = save(one.text, run({ saved: one.saved }), { Q1: B });
  assert.equal(two.text, text.replace('Included.\r\n', 'Included.\r\n- **Refund:** Not: Refund at once.\r\n'), 'a changed answer replaces its line, a withdrawn one goes');
  assert.equal(undo(two.text, two.saved), text);
  const other = save(text, run({ feature: 'Gift cards' }), { Q1: A });
  assert.ok(other.text.endsWith('- Two hours at most.\r\n\r\n## Gift cards\r\n\r\n- **Refund:** Refund at once.\r\n'));
  assert.equal(undo(other.text, other.saved), text, 'an emptied heading goes too');
});

test('a line edited by hand after saving is never overwritten', () => {
  const one = save('', run(), { Q1: A });
  const edited = one.text.replace('Refund at once.', 'Refund within a week.');
  assert.match(save(edited, run({ saved: one.saved }), { Q2: A }).text, /Refund within a week\.\n- \*\*When access ends:\*\* Access ends now\./);
});

test('changing an earlier decision rewrites that line, keeping it changes nothing', () => {
  const text = '## Billing\n\n- **Refund:** Full.\n- **Tax:** Included.\n';
  const clash = run({ questions: [q('Q1', 'Refund', 'Full.', { earlier: { feature: 'Billing', title: 'Refund', rule: 'Full.', ticketSays: 'x' } })] });
  assert.equal(save(text, clash, { Q1: A }).text, text);
  const changed = save(text, clash, { Q1: { custom: 'Half.' } });
  assert.equal(changed.text, text.replace('Full.', 'Half.'));
  assert.equal(undo(changed.text, changed.saved), text);
  assert.match(save('## Rooms\n\n- x\n', clash, { Q1: B }).text, /## Billing\n\n- \*\*Refund:\*\* Not: Full\./, 'if the old line has gone, the new rule is added');
});

test('a clash must quote the ticket and name a real decision', () => {
  const check = checkRecall('Customers get\n**no refund**. Ask a.person@corp.com.', [{ id: 'D1', feature: 'Billing', title: '', rule: 'Full refund.' }, { id: 'D2', feature: 'Billing', title: '', rule: 'x' }]);
  const c = (over) => ({ id: 'D1', ticketSays: 'customers get **no refund**', newRule: 'n', title: 't', question: 'q', whyItMatters: 'w', ...over });
  const reply = (conflicts, applies = [], feature = null) => check({ feature, applies, conflicts });
  assert.deepEqual(reply([c()], ['D2'], 'Billing'), []);
  assert.deepEqual(reply([c({ ticketSays: 'Ask redacted@example.com' })]), [], 'addresses are redacted in replies, so they are in the comparison too');
  assert.match(reply([c({ ticketSays: 'refunds are forbidden' })])[0], /word for word/);
  assert.match(reply([c()], ['D1'])[0], /listed twice/);
  assert.match(reply([], ['D9'])[0], /unknown decision/);
  assert.match(reply([], [], 'Rooms')[0], /existing features/);
  assert.match(check({})[0], /arrays/);
});
