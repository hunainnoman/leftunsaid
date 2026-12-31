// One self-contained HTML file: no network, no build step, safe to email.
import { clientMessage, tightenedTicket } from './lock.js';
import { STYLE, client } from './report-page.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderReport(run) {
  // "<" is escaped so nothing a model wrote can close the script element.
  const data = JSON.stringify(run).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(run.contract.title)}: left unsaid</title>
<style>${STYLE}</style>
</head>
<body>
<main id="app"></main>
<script>
{
const run = ${data};
${tightenedTicket}
${clientMessage}
(${client})(run, tightenedTicket, clientMessage);
}
</script>
</body>
</html>
`;
}
