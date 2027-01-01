// The short form of a run, for people's scripts and for Claude Code.
import path from 'node:path';

const ratio = (a, b) => (b ? Math.round((a / b) * 100) / 100 : null);

export function summary(run, dir) {
  const out = {
    title: run.contract.title, run: dir, report: path.join(dir, 'report.html'),
    versions: run.versions.map((v) => ({ id: v.id, agent: v.agent, ...(v.error ? { error: v.error } : {}) })),
    questions: run.questions.filter((q) => q.kind === 'ambiguity').map((q) => {
      const s = run.splits.find((x) => x.id === q.primary);
      return {
        id: q.id, severity: q.severity, question: q.question, why: q.whyItMatters, sameGuess: Boolean(q.unanimous),
        ...(q.earlier ? { conflictsWith: q.earlier } : {}),
        options: !s ? Object.entries(q.options).map(([key, x]) => ({ key, ...x })) : s.groups.map((g) => ({ key: g.key, ...q.options[g.key], chosenBy: g.versions.filter((v) => /^V/.test(v)).length })),
      };
    }),
    earlierDecisions: run.earlier ?? [],
    alsoWorthConfirming: run.sharedAssumptions.map((a) => a.ask),
    interfaceAssumptions: run.contract.forcedAssumptions,
  };
  if (run.answers) {
    out.answers = Object.fromEntries(Object.entries(run.answers).map(([id, a]) => [id, a.choice ?? a.custom]));
    out.ticket = path.join(dir, 'ticket.tightened.md');
    out.tests = path.join(dir, 'decisions.test.mjs');
    if (run.saved) out.savedTo = path.resolve(dir, run.decisionsFile);
  }
  if (run.verification) {
    const v = run.verification;
    out.verification = {
      sameBehaviour: { before: ratio(v.agreementBefore.same, v.agreementBefore.total), after: ratio(v.agreement.same, v.agreement.total) },
      decisionsFollowed: { before: ratio(...v.locks.before), after: ratio(...v.locks.after) },
      updatedTests: v.updated.map((u) => ({ question: u.question, situation: u.title, reason: u.reason })),
    };
  }
  return out;
}
