// Stands in for an AI command line tool: prompt on stdin, answer on stdout.
// Usage: node fake-ai.mjs [keeps|cuts|broken|fails]
let p = '';
for await (const d of process.stdin) p += d;
const mode = process.argv[2] ?? 'keeps';
const js = (access) => `\`\`\`js
function createSystem({ now }) {
  let cancelled = null;
  return {
    act(name) { if (name !== 'cancel') return { ok: false, reason: 'unknown' }; if (cancelled !== null) return { ok: false, reason: 'already' }; cancelled = now(); return { ok: true }; },
    query() { return { access: cancelled === null || ${access}, refundCents: 0 }; },
  };
}
\`\`\``;
const KEEPS = 'now() < cancelled + 20 * 86400000';
const cancel = { act: 'cancel', input: {} }, look = { query: 'status', input: {} };
const out = (v) => console.log(typeof v === 'string' ? v : JSON.stringify(v));

if (mode === 'fails') { console.error('quota exceeded'); process.exit(3); }
else if (/already has decisions on record/.test(p)) {
  const known = JSON.parse(/<decisions>\n([\s\S]*?)\n<\/decisions>/.exec(p)[1]), id = (re) => known.find((d) => re.test(d.rule))?.id;
  const refund = /Give no refund/.test(p) && id(/refunds 500/);
  out({
    feature: known[0].feature, applies: [id(/Access/)].filter(Boolean),
    conflicts: refund ? [{ id: refund, ticketSays: 'give  no refund', newRule: 'Cancelling never refunds.', title: 'Refund changes', question: 'Keep refunding?', whyItMatters: 'Money.' }] : [],
  });
}
else if (/Design the neutral test interface/.test(p)) out({
  title: 'Cancel <b>plan</b></script>', start: '2030-01-01T00:00:00Z', fixture: {}, forcedAssumptions: ['One plan each. Contact someone@corp.com'],
  actions: [{ name: 'cancel', description: '', input: {} }],
  queries: [{ name: 'status', description: '', input: {}, returns: { access: 'boolean', refundCents: 'integer' } }],
});
else if (/sharp QA lead/.test(p)) out({ scenarios: [{ title: 'Nothing happens', steps: [look] }] });
else if (/find every rule where they behave differently/.test(p)) out({ scenarios: [{ title: 'Cancel, then look', steps: [cancel, look] }] });
else if (/Find the opposite/.test(p)) out({ assumptions: /Give no refund/.test(p) ? [] : [{
  title: 'Refund on cancelling', question: 'Is there a refund?', whyItMatters: 'Money.', severity: 'high',
  current: { label: 'No refund', rule: 'Cancelling gives no refund.' }, alternative: { label: 'Full refund', rule: 'Cancelling refunds 500.' },
  scenario: { title: 'Cancel twice, then look at money', steps: [cancel, { advance: { days: 30 } }, look] },
}] });
else if (/Change it to follow this rule instead/.test(p)) out(js(KEEPS).replace('refundCents: 0', 'refundCents: cancelled === null ? 0 : 500'));
else if (/turn splits into the few questions/.test(p)) out({ duplicates: [], questions: [{
  title: 'Access after cancelling', question: 'When does access end?', whyItMatters: 'Trust.', severity: 'medium', kind: 'ambiguity', primary: 'S1', splits: ['S1'],
  options: { A: { label: 'Later', rule: 'Access continues for 20 days.' }, B: { label: 'Now', rule: 'Access ends at once.' } },
}] });
else if (/You are the developer on this ticket/.test(p)) {
  if (mode === 'broken') out('```js\nfunction createSystem( {\n```');
  else {
    let code = js(/Access ends at once/.test(p) || (mode === 'cuts' && !/Access continues/.test(p)) ? 'false' : KEEPS);
    if (/Cancelling refunds 500/.test(p)) code = code.replace('refundCents: 0', 'refundCents: cancelled === null ? 0 : 500');
    out(code);
  }
} else { console.error('unexpected prompt'); process.exit(4); }
