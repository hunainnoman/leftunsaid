// The project's memory: one Markdown file that people can read, edit and review.
// Everything here is plain text handling. No AI involved.

export const DECISIONS_FILE = 'leftunsaid.decisions.md';
const INTRO = `# Decisions

Rules this project has settled. leftunsaid reads this file before it checks a new ticket, so settled questions are not asked again. Edit it freely: one rule per line, under the feature it belongs to.
`;

const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const same = (a, b) => flat(a).toLowerCase() === flat(b).toLowerCase();
const plain = (title) => flat(title).replace(/\*/g, '').replace(/[\s:]+$/, '');
const toLine = (d) => `- ${d.title ? `**${d.title}:** ` : ''}${d.rule}`;
const bare = ({ feature, title, rule }) => ({ feature, title, rule });

/** Headings name features, list items are rules. Indented lines continue the rule above. */
function parse(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), entries = [], heads = [];
  let feature = 'General', open = null, fenced = false;
  lines.forEach((line, at) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; open = null; return; }
    if (fenced) return;
    const head = /^#{2,6}\s+(.+?)(?:\s+#+)?\s*$/.exec(line), item = /^[-*+]\s+(?:\*\*(.+?):?\*\*:?\s*)?(.*)$/.exec(line);
    if (head) { feature = flat(head[1]); heads.push({ feature, at }); open = null; }
    else if (item) { open = { feature, title: flat(item[1]), rule: flat(item[2]), at, end: at + 1 }; entries.push(open); }
    else if (open && /^\s+\S/.test(line)) { open.rule = flat(`${open.rule} ${line}`); open.end = at + 1; }
    else open = null;
  });
  return { lines, heads, entries: entries.filter((e) => e.rule) };
}

export const readDecisions = (text) => parse(text).entries.map((e, i) => ({ id: `D${i + 1}`, ...bare(e) }));

const locate = (entries, d) => entries.find((e) => same(e.feature, d.feature) && same(e.title, d.title) && same(e.rule, d.rule));

function swap(text, from, to) {
  const { lines, entries } = parse(text), e = locate(entries, from);
  if (!e) return null;
  lines.splice(e.at, e.end - e.at, toLine(to));
  return lines.join('\n');
}

function add(text, d) {
  const { lines, heads, entries } = parse(text);
  const head = heads.find((h) => same(h.feature, d.feature));
  if (!head) return `${text.trimEnd()}\n\n## ${flat(d.feature)}\n\n${toLine(d)}\n`;
  const last = entries.filter((e) => same(e.feature, d.feature)).at(-1);
  lines.splice(last ? last.end : head.at + 1, 0, ...(last ? [] : ['']), toLine(d));
  return lines.join('\n');
}

function remove(text, d) {
  const { lines, heads, entries } = parse(text), e = locate(entries, d);
  if (!e) return text;
  lines.splice(e.at, e.end - e.at);
  // Take the heading too if this was all that stood under it.
  const head = heads.findLast((h) => h.at < e.at);
  if (head) {
    let end = head.at + 1;
    while (end < lines.length && !lines[end].trim()) end++;
    if (end === lines.length || /^#{1,6}\s/.test(lines[end])) lines.splice(head.at, end - head.at);
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

/** What the answers mean for the file. Keeping an earlier decision changes nothing. */
function changes(run, answers) {
  const out = { add: [], replace: [] };
  for (const q of run.questions) {
    const a = answers[q.id];
    if (!a) continue;
    const rule = flat(a.choice ? q.options[a.choice].rule : a.custom);
    if (!q.earlier) out.add.push({ feature: flat(run.feature ?? run.contract.title), title: plain(q.title), rule });
    else if (a.choice !== 'A') out.replace.push({ from: bare(q.earlier), to: { ...bare(q.earlier), rule } });
  }
  return out;
}

/** The file as it was before this run saved anything, leaving every later edit alone. */
export function undo(text, saved) {
  if (!saved) return text;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let t = text.replace(/\r\n/g, '\n');
  for (const d of saved.added) t = remove(t, d);
  for (const { from, to } of saved.replaced) t = swap(t, to, from) ?? t;
  return eol === '\n' ? t : t.replace(/\n/g, eol);
}

/** Saving the same run again replaces its own lines, so a changed answer never leaves two rules. */
export function save(text, run, answers) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let t = undo(text, run.saved).replace(/\r\n/g, '\n');
  if (!t.trim()) t = INTRO;
  const saved = { added: [], replaced: [] }, todo = changes(run, answers);
  for (const r of todo.replace) {
    const next = swap(t, r.from, r.to);
    if (next === null) todo.add.push(r.to); else { t = next; saved.replaced.push(r); }
  }
  for (const d of todo.add) if (!locate(parse(t).entries, d)) { t = add(t, d); saved.added.push(d); }
  return { text: eol === '\n' ? t : t.replace(/\n/g, eol), saved };
}
