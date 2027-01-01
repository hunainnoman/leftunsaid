export const STYLE = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#170b1b);--ink:light-dark(#231029,#f6eef8);--soft:light-dark(#6a5a70,#b8a7bf);--line:light-dark(#dfd6e2,#47304f);--tint:light-dark(#f7f2f8,#231228);--pick:light-dark(#8a1f6b,#ff9bd6);--stage:#2b1033;--stage2:#3b1a45;--on:#fbf3fd;--onsoft:#cdb6d5}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;overflow-x:clip;padding-bottom:96px}
h1,h2,h3,p{margin:0}h1,h2{font-weight:650;letter-spacing:-.02em;line-height:1.08;text-wrap:balance}
h1{font-size:clamp(32px,5vw,54px);max-width:21ch}h2{font-size:clamp(25px,3vw,34px)}h3{font-size:22px;line-height:1.25;letter-spacing:-.01em;text-wrap:balance}
.band{padding:clamp(32px,5vw,68px) max(5vw,18px)}.in{max-width:1180px;margin:auto}
.stage{background:var(--stage);color:var(--on)}.stage .soft{color:var(--onsoft)}.soft{color:var(--soft)}
.hero{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:40px;align-items:end}
.hero p{margin-top:16px;max-width:56ch;color:var(--onsoft);font-size:18px}
.ticket{background:#fff8e7;color:#2b2115;padding:18px 20px;border-radius:3px;max-height:230px;overflow:auto;white-space:pre-wrap;font-size:14px;line-height:1.5;box-shadow:0 14px 30px #0006}
.scroll{overflow-x:auto}.map{margin-top:36px}.map svg{display:block}.map a{cursor:pointer}.map text{fill:var(--on);font:600 14px "Segoe UI",system-ui,sans-serif}.map .t2{fill:var(--onsoft);font-weight:400;font-size:13px}
.proof{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:32px;margin-top:24px}
.big{font-size:clamp(36px,5vw,60px);font-weight:650;letter-spacing:-.03em;line-height:1.1;font-variant-numeric:tabular-nums}.big i{font-style:normal;color:var(--soft);font-weight:400}
.q{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,56px);padding-block:40px;border-top:1px solid var(--line);scroll-margin-top:12px}
.q>div>p{margin-top:8px}.sev{font-size:14px;color:var(--soft);margin-bottom:6px}.sev b{color:var(--pick)}
fieldset{border:0;padding:0;margin:20px 0 0;display:grid;gap:10px}
.opt{display:grid;grid-template-columns:22px 1fr auto;gap:12px;align-items:start;padding:14px 16px;border:1px solid var(--line);border-radius:10px;cursor:pointer;min-height:44px}
.opt:hover{background:var(--tint)}.opt:has(input:checked){border-color:var(--pick);box-shadow:inset 0 0 0 1px var(--pick);background:var(--tint)}
.opt input[type=radio]{width:18px;height:18px;margin:3px 0 0;accent-color:var(--pick)}.opt span{display:block;color:var(--soft);font-size:15px}
.opt input[type=text]{width:100%;font:inherit;font-size:16px;color:inherit;background:none;border:0;border-bottom:1px solid var(--line);padding:2px 0}
.dots{display:flex;gap:4px;padding-top:6px}.opt .dots{display:flex}.dot{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:0 0 0 1px #0003}.ghost{background:none;box-shadow:none;border:2px dashed currentColor}
.ev{background:var(--stage);color:var(--on);border-radius:12px;padding:22px;align-self:start}.ev h4{margin:0 0 14px;font-size:16px;font-weight:600}
.ev ol{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--onsoft)}.ev li{padding:5px 0;font-size:14px;overflow-wrap:anywhere}.ev li small{color:var(--onsoft);font-size:13px}
.res{display:grid;gap:8px;margin-top:14px}.res div{display:flex;gap:12px;background:var(--stage2);padding:10px 12px;border-radius:8px;font-size:15px}.res .dots{flex:none}.res p{overflow-wrap:anywhere}
.list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:24px 40px;margin-top:24px;padding:0;list-style:none}.list b{display:block}.list li{border-top:1px solid var(--line);padding-top:14px}
table{border-collapse:collapse;width:100%;margin-top:20px;font-size:14px}th{text-align:center;font-weight:600}th:first-child,td:first-child{text-align:left;padding-left:0}td,th{padding:7px 6px;border-bottom:1px solid var(--line);text-align:center}
.cell{display:inline-grid;place-items:center;width:28px;height:24px;border-radius:5px;font-weight:600;font-size:13px;border:1px solid var(--line)}.c1{background:#ffb3a3;color:#231029;border:0}.c2{background:#a8d8ff;color:#231029;border:0}.c3{background:#ffe08a;color:#231029;border:0}.c4{background:#d4c1ff;color:#231029;border:0}
details{border-top:1px solid var(--line);padding:12px 0}summary{cursor:pointer;min-height:32px;font-weight:600}pre{overflow:auto;max-height:460px;background:var(--tint);padding:16px;border-radius:8px;font:13px/1.5 ui-monospace,Consolas,monospace}
.bar{position:fixed;inset:auto 0 0;background:var(--stage);color:var(--on);padding:12px max(5vw,18px);z-index:5;border-top:1px solid #6b4377}.bar .in{display:flex;gap:10px 18px;align-items:center;flex-wrap:wrap}.bar p{flex:1 1 260px;font-size:15px}
button{font:600 15px/1 inherit;font-family:inherit;min-height:44px;padding:0 16px;border-radius:8px;border:1px solid #8f6a9b;background:none;color:var(--on);cursor:pointer}button.main{background:var(--on);color:var(--stage);border-color:var(--on)}button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid #ff9bd6;outline-offset:2px}
@media(max-width:820px){.hero,.q{grid-template-columns:minmax(0,1fr)}.bar p{flex-basis:100%;font-size:14px}.bar #cmd{display:none}.bar button{flex:1;padding:0 8px;font-size:14px}body{padding-bottom:140px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{.bar{display:none}.ev,.stage{print-color-adjust:exact}}
`;

/** Runs in the browser. Everything from the run is escaped before it becomes markup. */
export function client(run, tightenedTicket, clientMessage) {
  const COLORS = ['#ff8a73', '#6ec3ff', '#ffd45e', '#7be3b0', '#c9a6ff', '#ff9bd6', '#b8e05a', '#f2f2f2'];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const colorOf = (id) => COLORS[run.versions.findIndex((v) => v.id === id) % COLORS.length];
  const working = run.versions.filter((v) => !v.error);
  const asks = run.questions.filter((q) => q.kind === 'ambiguity' && !q.earlier);
  const clashes = run.questions.filter((q) => q.earlier), all = [...clashes, ...asks], earlier = run.earlier || [];
  const bugs = run.questions.filter((q) => q.kind === 'defect');
  const silent = asks.filter((q) => q.unanimous).length;
  const splitOf = (q) => run.splits.find((s) => s.id === q.primary);
  const dots = (ids) => (/^C/.test(ids[0]) ? '<span class="dots"><i class="dot ghost" title="Built to challenge the shared guess"></i></span>' : '<span class="dots">' + ids.map((v) => '<i class="dot" style="--c:' + colorOf(v) + '" title="' + esc(v) + '"></i>').join('') + '</span>');
  const words = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : 'n/a');

  const show = (v, key) => {
    if (v === null) return 'nothing';
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (typeof v === 'number' && /cents/i.test(key || '')) return (v / 100).toFixed(2);
    if (typeof v === 'string') return /^\d{4}-\d\d-\d\dT/.test(v) ? v.slice(0, 16).replace('T', ' ') : v;
    if (Array.isArray(v)) return v.length ? v.map((x) => (x && typeof x === 'object' ? Object.entries(x).map(([k, y]) => label(k) + ' ' + show(y, k)).join(', ') : show(x, key))).join('; ') : 'none';
    if (typeof v === 'object') return Object.entries(v).map(([k, y]) => label(k) + ' ' + show(y, k)).join(', ');
    return String(v);
  };
  const label = (k) => words(k).replace(/ (in )?cents$/, '');
  const pick = (v, p) => p.reduce((x, k) => (x == null ? null : x[k] ?? null), v);
  const stepText = (s) => {
    if (s.advance) return '<b>' + Object.entries(s.advance).filter(([, n]) => n).map(([u, n]) => n + ' ' + (n === 1 ? u.slice(0, -1) : u)).join(', ') + ' later</b>';
    const input = Object.entries(s.input || {}).map(([k, v]) => label(k) + ': ' + show(v, k)).join(', ');
    return (s.act ? '<b>' + esc(words(s.act)) + '</b>' : 'Check ' + esc(words(s.query).replace(/^(get|check|list|show) /, ''))) + (input ? ' <small>' + esc(input) + '</small>' : '');
  };
  const result = (s, g) => {
    if (g.value && typeof g.value === 'object' && Object.keys(g.value).join() === 'ok' && !run.scenarios.find((x) => x.id === s.scenarioId).steps[s.step].query) return g.value.ok ? 'Allowed' : 'Refused';
    return s.differsAt.slice(0, 4).map((p) => {
      const names = p.filter((k) => typeof k === 'string');
      const key = names[names.length - 1];
      return (key ? label(key) + ': ' : '') + show(pick(g.value, p), key);
    }).join(' · ');
  };
  const evidence = (q) => {
    if (q.earlier) return '<div class="ev"><h4>Decided earlier, for ' + esc(q.earlier.feature) + '</h4><div class="res"><div><p>' + esc(q.earlier.rule) + '</p></div></div><h4 style="margin-top:22px">This ticket says</h4><div class="res"><div><p>“' + esc(q.earlier.ticketSays) + '”</p></div></div></div>';
    const s = splitOf(q), sc = run.scenarios.find((x) => x.id === s.scenarioId);
    return '<div class="ev"><h4>' + esc(sc.title) + '</h4><ol>' + sc.steps.slice(0, s.step + 1).map((x) => '<li>' + stepText(x) + '</li>').join('') + '</ol><div class="res">' +
      s.groups.map((g) => '<div>' + dots(g.versions) + '<p>' + esc(result(s, g)) + '</p></div>').join('') + '</div></div>';
  };

  // The picture: one thread per version, together until a question pulls them apart.
  const map = () => {
    const W = 168, L = 70, H = 210, mid = 84, gap = 5, n = asks.length, width = L + W * n + 60;
    const paths = working.map((v, i) => {
      const rest = mid + (i - (working.length - 1) / 2) * gap;
      let d = 'M0 ' + rest + ' H' + L;
      asks.forEach((q, k) => {
        const x = L + W * k, gs = splitOf(q).groups, gi = gs.findIndex((g) => g.versions.includes(v.id));
        if (gi < 0) { d += ' H' + (x + W); return; }
        const lane = 26 + (gi * 116) / Math.max(1, gs.length - 1), y = lane + (gs[gi].versions.indexOf(v.id) - (gs[gi].versions.length - 1) / 2) * gap;
        d += ' C' + (x + 26) + ' ' + rest + ' ' + (x + 20) + ' ' + y + ' ' + (x + 50) + ' ' + y + ' H' + (x + W - 50) + ' C' + (x + W - 20) + ' ' + y + ' ' + (x + W - 26) + ' ' + rest + ' ' + (x + W) + ' ' + rest;
      });
      return '<path d="' + d + ' H' + width + '" fill="none" stroke="' + colorOf(v.id) + '" stroke-width="3"/>';
    }).join('');
    const ghosts = asks.map((q, k) => {
      if (!q.unanimous) return '';
      const x = L + W * k;
      return '<path d="M' + x + ' ' + mid + ' C' + (x + 26) + ' ' + mid + ' ' + (x + 20) + ' 142 ' + (x + 50) + ' 142 H' + (x + W - 50) + ' C' + (x + W - 20) + ' 142 ' + (x + W - 26) + ' ' + mid + ' ' + (x + W) + ' ' + mid + '" fill="none" stroke="#fbf3fd" stroke-opacity=".6" stroke-width="2" stroke-dasharray="3 6"/>';
    }).join('');
    const names = asks.map((q, k) => {
      const lines = ['']; for (const w of q.title.split(' ')) { if ((lines[lines.length - 1] + ' ' + w).length > 19) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); }
      const x = L + W * k + W / 2;
      return '<a href="#' + q.id + '"><rect x="' + (x - W / 2) + '" y="0" width="' + W + '" height="' + H + '" fill="transparent"/>' + lines.slice(0, 3).map((t, j) => '<text x="' + x + '" y="' + (172 + j * 17) + '" text-anchor="middle">' + esc(t) + '</text>').join('') + '</a>';
    }).join('');
    return '<div class="map scroll" tabindex="0" role="group" aria-label="Where the versions part ways"><svg width="' + width + '" height="' + H + '" viewBox="0 0 ' + width + ' ' + H + '">' + ghosts + paths + names + '</svg></div>';
  };

  const legend = '<p class="soft" style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;margin-top:20px">' + run.versions.map((v) => '<span style="display:inline-flex;gap:7px;align-items:center"><i class="dot" style="--c:' + colorOf(v.id) + '"></i>' + esc(v.id + ' ' + v.agent.replace(/^cmd:/, '')) + (v.error ? ' (failed)' : '') + '</span>').join('') + (silent ? '<span style="display:inline-flex;gap:7px;align-items:center"><i class="dot ghost"></i>the choice nobody made</span>' : '') + '</p>';
  const question = (q) => {
    const s = splitOf(q), chosen = (run.answers || {})[q.id] || {};
    return '<article class="q" id="' + q.id + '"><div><p class="sev">' + q.id + ' · ' + (q.earlier ? '<b>conflicts with an earlier decision</b>' : q.severity === 'high' ? '<b>high impact</b>' : esc(q.severity) + ' impact') + (q.unanimous ? ' · every version guessed the same' : '') + '</p><h3>' + esc(q.question) + '</h3><p class="soft">' + esc(q.whyItMatters) + '</p><fieldset><legend class="sev" style="padding:0">What should happen?</legend>' +
      (s ? s.groups : [{ key: 'A' }, { key: 'B' }]).map((g) => '<label class="opt"><input type="radio" name="' + q.id + '" value="' + g.key + '"' + (chosen.choice === g.key ? ' checked' : '') + '><div><b>' + esc(q.options[g.key].label) + '</b><span>' + esc(q.options[g.key].rule) + '</span></div>' + (s ? dots(g.versions) : '') + '</label>').join('') +
      '<label class="opt"><input type="radio" name="' + q.id + '" value="custom"' + (chosen.custom ? ' checked' : '') + '><div><b>Something else</b><input type="text" id="' + q.id + '-text" aria-label="Your own rule" placeholder="Describe the rule" value="' + esc(chosen.custom || '') + '"></div></label></fieldset></div>' + evidence(q) + '</article>';
  };
  const matrix = (m) => '<div class="scroll"><table><thead><tr><th>Situation</th>' + working.map((v) => '<th>' + v.id + '</th>').join('') + '</tr></thead><tbody>' + run.scenarios.map((s) => '<tr><td>' + esc(s.title) + '</td>' + working.map((v) => { const c = m[s.id][v.id]; return '<td><span class="cell ' + (c ? 'c' + Math.min(c, 4) : '') + '">' + (c === null || c === undefined ? '×' : String.fromCharCode(65 + c)) + '</span></td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
  const section = (title, intro, body) => '<section class="band"><div class="in"><h2>' + title + '</h2>' + (intro ? '<p class="soft" style="margin-top:10px;max-width:68ch">' + intro + '</p>' : '') + body + '</div></section>';

  const ver = run.verification;
  const a = run.agreement;
  let html = '<header class="band stage"><div class="in"><div class="hero"><div><h1>' + (asks.length ? plural(working.length, 'version', 'versions') + ' of one ticket, ' + plural(asks.length, 'open decision', 'open decisions') : 'Every version did the same thing') + '</h1><p>Each version was built separately from the same ticket, then put through ' + a.total + ' identical situations. They all behaved the same way in ' + a.same + '. ' + (silent ? 'They disagreed on ' + plural(asks.length - silent, 'decision', 'decisions') + '. On the other ' + silent + ' they all made the same silent guess, so a version with the opposite rule was built to show it matters.' : 'Each fork below is something the ticket never decided.') + '</p></div><div class="ticket" tabindex="0">' + esc(run.ticket.trim()) + '</div></div>' + (asks.length ? map() : '') + legend + '</div></header>';
  if (ver) {
    const l = ver.locks, b = ver.agreementBefore;
    html += section('After answering, the versions were rebuilt', 'Same models, same situations. The only change was the decisions added to the ticket.', '<div class="proof"><div><p class="big"><i>' + pct(b.same, b.total) + ' →</i> ' + pct(ver.agreement.same, ver.agreement.total) + '</p><p class="soft">of situations handled identically by every version</p></div><div><p class="big"><i>' + pct(l.before[0], l.before[1]) + ' →</i> ' + pct(l.after[0], l.after[1]) + '</p><p class="soft">of checks on your decisions passed</p></div></div>' + (ver.updated.length ? '<details style="margin-top:28px"><summary>' + plural(ver.updated.length, 'check was', 'checks were') + ' updated and left out of this score</summary><p class="soft">Another answer changed the expected result. A reviewing AI chose between the old and new result without knowing which was which.</p><ul class="list">' + ver.updated.map((u) => '<li><b>' + esc(u.title) + '</b><span class="soft">' + esc(u.reason) + '</span></li>').join('') + '</ul></details>' : ''));
  }
  if (clashes.length) html += section('This ticket conflicts with ' + plural(clashes.length, 'earlier decision', 'earlier decisions'), 'The versions were built the way the ticket says. An AI noticed these by reading, and each one quotes the ticket, but no code was run to prove it.', '<div style="margin-top:28px">' + clashes.map(question).join('') + '</div>');
  if (asks.length) html += section('Decide these before anyone builds it', '', '<div style="margin-top:28px">' + asks.map(question).join('') + '</div>');
  if (earlier.length) html += section('Settled earlier, so not asked again', 'Every version was given these saved decisions along with the ticket.', '<ul class="list">' + earlier.map((d) => '<li><b>' + esc(d.rule) + '</b><span class="soft">' + esc(d.feature) + '</span></li>').join('') + '</ul>');
  if (run.sharedAssumptions.length) html += section('Also worth confirming', 'These look like silent guesses too, but a test version did not prove a difference. Treat them as an AI reading of the code, not a measured result.', '<ul class="list">' + run.sharedAssumptions.map((s) => '<li><b>' + esc(s.assumption) + '</b><span class="soft">' + esc(s.ask) + '</span></li>').join('') + '</ul>');
  if (run.contract.forcedAssumptions.length) html += section('What the comparison itself assumed', 'To compare the versions, they needed a common interface. It had to take these as given.', '<ul class="list">' + run.contract.forcedAssumptions.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>');
  if (bugs.length || run.crashes.length) html += section('Judged to be mistakes, not open decisions', 'These versions differed because one of them got it wrong.', '<ul class="list">' + bugs.map((q) => '<li><b>' + esc(q.title) + '</b>' + splitOf(q).groups.map((g) => '<span class="soft" style="display:flex;gap:10px">' + dots(g.versions) + esc(q.options[g.key].rule) + '</span>').join('') + '</li>').join('') + run.crashes.map((c) => '<li><b>' + esc(c.version) + ' crashed</b><span class="soft">' + esc(run.scenarios.find((s) => s.id === c.scenarioId).title + ': ' + c.message) + '</span></li>').join('') + '</ul>');
  html += section('Every situation, every version', 'Versions with the same letter behaved identically from start to finish. A is the most common behaviour, which does not make it right.' + (ver ? ' This is the first round, before the decisions.' : ''), matrix(run.matrix));
  html += section('The versions', '', '<div style="margin-top:20px">' + run.versions.filter((v) => v.code).map((v) => '<details><summary>' + esc(v.id + ', built by ' + v.agent) + '</summary><pre>' + esc(v.code) + '</pre></details>').join('') + '</div>');
  if (all.length) html += '<aside class="bar"><div class="in"><p id="status" role="status"></p><button id="msg">Copy questions for client</button><button id="cmd">Copy answers</button><button id="dl" class="main">Download tightened ticket</button></div></aside>';
  html += '<footer class="band soft" style="padding-block:0 40px"><div class="in">Made with leftunsaid. AI wrote the versions and the wording of the questions. Every difference shown here was found by running the code.</div></footer>';
  document.getElementById('app').innerHTML = html;
  if (!all.length) return;

  const $ = (id) => document.getElementById(id);
  const answers = () => {
    const out = {};
    for (const q of all) {
      const r = document.querySelector('input[name="' + q.id + '"]:checked');
      if (!r) continue;
      const t = $(q.id + '-text').value.trim();
      if (r.value !== 'custom') out[q.id] = { choice: r.value }; else if (t) out[q.id] = { custom: t };
    }
    return out;
  };
  const refresh = () => {
    const ans = answers(), n = Object.keys(ans).length;
    // The versions followed the ticket, so they match "change it" and never "keep the earlier decision".
    const fits = (v, q, x) => x.choice && (q.earlier ? x.choice === 'B' : splitOf(q).groups.find((g) => g.key === x.choice).versions.includes(v.id));
    const left = working.filter((v) => Object.entries(ans).every(([id, x]) => fits(v, all.find((q) => q.id === id), x)));
    $('status').textContent = !n ? 'Choose an answer for each question.' : n + ' of ' + all.length + ' decided. ' + (left.length ? left.map((v) => v.id).join(', ') + (left.length === 1 ? ' matches' : ' match') + ' your choices so far.' : 'No version guessed everything you want.');
    $('dl').disabled = $('cmd').disabled = !n;
  };
  document.addEventListener('input', (e) => {
    if (e.target.type === 'text') document.querySelector('input[name="' + e.target.id.replace('-text', '') + '"][value=custom]').checked = true;
    refresh();
  });
  const copy = async (btn, text) => {
    const old = btn.textContent;
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove();
    }
    btn.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { btn.textContent = old; }, 1500);
  };
  $('msg').onclick = (e) => copy(e.currentTarget, clientMessage(run));
  $('cmd').onclick = (e) => copy(e.currentTarget, 'leftunsaid resolve <run-folder> --answers "' + Object.entries(answers()).map(([id, x]) => id + '=' + (x.choice || x.custom.replace(/["$`\\\r\n]/g, ' '))).join(',') + '"');
  $('dl').onclick = () => {
    const url = URL.createObjectURL(new Blob([tightenedTicket(run, answers())], { type: 'text/markdown' }));
    const l = document.createElement('a'); l.href = url; l.download = 'ticket.tightened.md'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  refresh();
}
