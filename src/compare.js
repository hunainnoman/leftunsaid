// Decides, without any AI, where versions behave differently.

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/;

/** Keep only fields the contract declares, and iron out formatting that carries no meaning. */
export function normalize(value, shape) {
  if (value === undefined || value === null) return null;
  if (Array.isArray(shape) && shape.length) return Array.isArray(value) ? value.map((v) => normalize(v, shape[0])) : normalize(value);
  if (shape && typeof shape === 'object' && !Array.isArray(shape) && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.keys(shape).sort().map((k) => [k, normalize(value[k], shape[k])]));
  }
  if (typeof value === 'number') return Math.round(value * 1e6) / 1e6;
  if (typeof value === 'string') return ISO.test(value) ? new Date(value).toISOString() : value;
  if (Array.isArray(value)) return value.map((v) => normalize(v));
  if (typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((k) => [k, normalize(value[k])]));
  return value;
}

/** The comparable outcome of one step. Error wording is deliberately ignored. */
export function outcome(entry, step, contract) {
  if (entry.kind === 'act') return { ok: entry.ok };
  if (entry.kind === 'query') return normalize(entry.value, contract.queries.find((q) => q.name === step.query)?.returns);
  return null;
}

export function crashed(trace, scenario) {
  return !trace || trace.length !== scenario.steps.length || trace.some((t) => t.kind === 'error');
}

/**
 * Walk each scenario step by step. When versions part ways, record it, then keep
 * following each camp separately, so a later split inside one camp is found too.
 */
export function findSplits(contract, scenarios, tracesByVersion) {
  const splits = [], crashes = [], matrix = {};
  for (const sc of scenarios) {
    const alive = [];
    matrix[sc.id] = {};
    for (const [v, traces] of Object.entries(tracesByVersion)) {
      const t = traces[sc.id];
      if (crashed(t, sc)) {
        const e = t?.find((x) => x.kind === 'error');
        crashes.push({ version: v, scenarioId: sc.id, at: e?.at ?? 'run', message: e?.message ?? 'no result' });
        matrix[sc.id][v] = null;
      } else alive.push(v);
    }
    const walk = (versions, from) => {
      if (versions.length < 2) return;
      for (let i = from; i < sc.steps.length; i++) {
        const groups = new Map();
        for (const v of versions) {
          const value = outcome(tracesByVersion[v][sc.id][i], sc.steps[i], contract);
          const k = JSON.stringify(value);
          if (!groups.has(k)) groups.set(k, { versions: [], value });
          groups.get(k).versions.push(v);
        }
        if (groups.size > 1) {
          const list = [...groups.values()].sort((a, b) => b.versions.length - a.versions.length);
          splits.push({
            id: `S${splits.length + 1}`, scenarioId: sc.id, step: i,
            groups: list.map((g, n) => ({ key: String.fromCharCode(65 + n), ...g })),
            differsAt: differingPaths(list.map((g) => g.value)),
          });
          for (const g of list) walk(g.versions, i + 1);
          return;
        }
      }
    };
    walk(alive, 0);
    const camps = new Map();
    for (const v of alive) {
      const k = JSON.stringify(sc.steps.map((s, i) => outcome(tracesByVersion[v][sc.id][i], s, contract)));
      if (!camps.has(k)) camps.set(k, []);
      camps.get(k).push(v);
    }
    [...camps.values()].sort((a, b) => b.length - a.length).forEach((vs, n) => vs.forEach((v) => { matrix[sc.id][v] = n; }));
  }
  return { splits, crashes, matrix, agreement: agreement(matrix) };
}

/** Share of scenarios on which every version that ran did exactly the same thing. */
export function agreement(matrix) {
  const rows = Object.values(matrix).map((r) => Object.values(r).filter((c) => c !== null)).filter((r) => r.length > 1);
  const same = rows.filter((r) => r.every((c) => c === 0)).length;
  return { same, total: rows.length, ratio: rows.length ? same / rows.length : null };
}

const isObj = (v) => v !== null && typeof v === 'object';
export function differingPaths(values, base = []) {
  const first = JSON.stringify(values[0]);
  if (values.every((v) => JSON.stringify(v) === first)) return [];
  const arrays = values.every(Array.isArray);
  const objects = values.every((v) => isObj(v) && !Array.isArray(v));
  if (objects || (arrays && values.every((v) => v.length === values[0].length))) {
    const keys = [...new Set(values.flatMap((v) => Object.keys(v)))];
    return keys.flatMap((k) => differingPaths(values.map((v) => v[k] ?? null), [...base, arrays ? Number(k) : k]));
  }
  return [base];
}
export const pick = (value, p) => p.reduce((v, k) => (v == null ? null : v[k] ?? null), value);
