/** Quality analytics: open/overdue logic, Pareto, c-chart, ageing, cost of poor quality, recurrence, block risk, equipment reliability. Pure functions. */
import type { Equipment, NCR, Severity, Store } from './types';

export const DAY = 86400e3;
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export const isOpen = (n: NCR) => n.stage !== 'Closed' && n.stage !== 'Cancelled';
export const isOverdue = (n: NCR, today = todayIso()) => isOpen(n) && n.targetDate < today;
export const closedLate = (n: NCR) => n.stage === 'Closed' && !!n.closedDate && n.closedDate > n.targetDate;
export const ageDays = (n: NCR, today = todayIso()) => daysBetween(n.raisedDate, n.closedDate ?? today);
export const costOf = (n: NCR) => (n.cost ? n.cost.hours * n.cost.rate + n.cost.material + n.cost.other : 0);
export const SEV_W: Record<Severity, number> = { Critical: 5, Major: 3, Minor: 1 };

export interface Kpis { total: number; open: number; overdue: number; critical: number; closed: number; onTime: number; mttc: number; medianTtc: number; copq: number; classHolds: number; raised30: number; closed30: number }
export function kpis(ncrs: NCR[], today = todayIso()): Kpis {
  const live = ncrs.filter((n) => n.stage !== 'Cancelled'), open = live.filter(isOpen), closed = live.filter((n) => n.stage === 'Closed' && n.closedDate);
  const ttc = closed.map((n) => daysBetween(n.raisedDate, n.closedDate!)).sort((a, b) => a - b);
  const in30 = (d?: string) => !!d && daysBetween(d, today) <= 30 && daysBetween(d, today) >= 0;
  return {
    total: live.length, open: open.length, overdue: open.filter((n) => n.targetDate < today).length, critical: open.filter((n) => n.severity === 'Critical').length,
    closed: closed.length, onTime: closed.length ? (closed.filter((n) => n.closedDate! <= n.targetDate).length / closed.length) * 100 : NaN,
    mttc: ttc.length ? ttc.reduce((s, x) => s + x, 0) / ttc.length : NaN, medianTtc: ttc.length ? ttc[ttc.length >> 1] : NaN,
    copq: live.reduce((s, n) => s + costOf(n), 0), classHolds: open.filter((n) => n.classHold).length,
    raised30: live.filter((n) => in30(n.raisedDate)).length, closed30: closed.filter((n) => in30(n.closedDate)).length,
  };
}

/** Pareto: categories sorted by weight, with cumulative share; the "vital few" are those up to and including the one that crosses 80 % */
export interface ParetoRow { key: string; n: number; share: number; cum: number; vital: boolean }
export function pareto<T>(items: T[], key: (x: T) => string | undefined, weight: (x: T) => number = () => 1): ParetoRow[] {
  const m = new Map<string, number>();
  for (const x of items) { const k = key(x); if (k) m.set(k, (m.get(k) ?? 0) + weight(x)); }
  const tot = [...m.values()].reduce((s, v) => s + v, 0) || 1;
  let cum = 0, crossed = false;
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => {
    const vital = !crossed; cum += n; if (cum / tot >= 0.8) crossed = true;
    return { key: k, n, share: (n / tot) * 100, cum: (cum / tot) * 100, vital };
  });
}

/** months between two ISO dates inclusive, as YYYY-MM */
export function months(from: string, to: string) {
  const out: string[] = []; let y = +from.slice(0, 4), m = +from.slice(5, 7);
  const Y = +to.slice(0, 4), M = +to.slice(5, 7);
  while (y < Y || (y === Y && m <= M)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
export function monthly(ncrs: NCR[], n = 12, today = todayIso()) {
  const end = today.slice(0, 7), d = new Date(Date.parse(today.slice(0, 7) + '-01')); d.setUTCMonth(d.getUTCMonth() - (n - 1));
  const ms = months(d.toISOString().slice(0, 10), end + '-01');
  return ms.map((m) => ({ m, raised: ncrs.filter((x) => x.stage !== 'Cancelled' && x.raisedDate.startsWith(m)).length, closed: ncrs.filter((x) => x.closedDate?.startsWith(m)).length, cost: ncrs.filter((x) => x.raisedDate.startsWith(m)).reduce((s, x) => s + costOf(x), 0) }));
}

/**
 * c-chart (Shewhart) for the count of NCRs per period: centre line c̄, limits c̄ ± 3√c̄ (lower limit floored at 0).
 * Signals: rule 1 — a point beyond a control limit; rule 2 — 8 consecutive points on one side of the centre line.
 * The current, incomplete period is excluded from the limits.
 */
export function cChart(counts: number[], excludeLast = true) {
  const base = excludeLast ? counts.slice(0, -1) : counts;
  const c = base.length ? base.reduce((s, x) => s + x, 0) / base.length : 0;
  const ucl = c + 3 * Math.sqrt(c), lcl = Math.max(0, c - 3 * Math.sqrt(c));
  const sig = counts.map(() => '' as '' | 'beyond' | 'run');
  counts.forEach((x, i) => { if (x > ucl || x < lcl) sig[i] = 'beyond'; });
  for (let i = 7; i < counts.length; i++) {
    const w = counts.slice(i - 7, i + 1);
    if (w.every((x) => x > c) || w.every((x) => x < c)) for (let j = i - 7; j <= i; j++) if (!sig[j]) sig[j] = 'run';
  }
  return { c, ucl, lcl, sig };
}

export const AGE_BUCKETS = ['0–7 d', '8–30 d', '31–60 d', '61–90 d', '> 90 d'];
export function ageing(ncrs: NCR[], today = todayIso()) {
  const b = AGE_BUCKETS.map((k) => ({ k, Critical: 0, Major: 0, Minor: 0 }));
  for (const n of ncrs.filter(isOpen)) { const a = ageDays(n, today), i = a <= 7 ? 0 : a <= 30 ? 1 : a <= 60 ? 2 : a <= 90 ? 3 : 4; b[i][n.severity]++; }
  return b;
}

/** time to close by severity: median and 80th percentile, days */
export function ttcBy(ncrs: NCR[]) {
  return (['Critical', 'Major', 'Minor'] as Severity[]).map((s) => {
    const d = ncrs.filter((n) => n.severity === s && n.stage === 'Closed' && n.closedDate).map((n) => daysBetween(n.raisedDate, n.closedDate!)).sort((a, b) => a - b);
    const q = (p: number) => (d.length ? d[Math.min(d.length - 1, Math.floor(p * d.length))] : NaN);
    return { s, n: d.length, median: q(0.5), p80: q(0.8) };
  });
}

/**
 * Recurrence: the same defect (category + sub-type) seen three or more times within any 365 days.
 * A pattern is active while the last occurrence is within 90 days.
 */
export interface Pattern { key: string; category: string; subtype: string; cause?: string; n: number; vessels: string[]; blocks: string[]; first: string; last: string; open: number; cost: number; lessons: string[]; ids: string[]; active: boolean }
export function patterns(ncrs: NCR[], today = todayIso()): Pattern[] {
  const g = new Map<string, NCR[]>();
  for (const n of ncrs) { if (n.stage === 'Cancelled') continue; const k = `${n.category}|${n.subtype ?? ''}`; g.set(k, [...(g.get(k) ?? []), n]); }
  const out: Pattern[] = [];
  for (const [k, list] of g) {
    const vessels = [...new Set(list.map((n) => n.vessel))];
    const ds = list.map((n) => n.raisedDate).sort();
    if (!ds.some((d, i) => i >= 2 && daysBetween(ds[i - 2], d) <= 365)) continue;
    const causes = list.map((n) => n.rootCat).filter(Boolean) as string[];
    const cause = causes.length ? [...causes.reduce((m, c) => m.set(c, (m.get(c) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0][0] : undefined;
    const dates = list.map((n) => n.raisedDate).sort();
    out.push({
      key: k, category: list[0].category, subtype: list[0].subtype ?? '', cause, n: list.length, vessels, blocks: [...new Set(list.map((n) => n.block ?? ''))].filter(Boolean),
      first: dates[0], last: dates[dates.length - 1], open: list.filter(isOpen).length, cost: list.reduce((s, n) => s + costOf(n), 0),
      lessons: [...new Set(list.map((n) => n.lesson).filter(Boolean) as string[])], ids: list.map((n) => n.id), active: daysBetween(dates[dates.length - 1], today) <= 90,
    });
  }
  return out.sort((a, b) => Number(b.active) - Number(a.active) || b.n - a.n);
}

/** block risk: severity-weighted NCR count with a 120-day half-life, so recent problems dominate */
export function blockRisk(ncrs: NCR[], vessel: string, today = todayIso(), halfLife = 120) {
  const m = new Map<string, { score: number; n: number; open: number }>();
  for (const n of ncrs) {
    if (n.vessel !== vessel || !n.block || n.stage === 'Cancelled') continue;
    const w = SEV_W[n.severity] * Math.pow(0.5, Math.max(0, daysBetween(n.raisedDate, today)) / halfLife) * (isOpen(n) ? 1.5 : 1);
    const e = m.get(n.block) ?? { score: 0, n: 0, open: 0 }; e.score += w; e.n++; if (isOpen(n)) e.open++; m.set(n.block, e);
  }
  return m;
}

/**
 * Equipment reliability. MTBF = time in service ÷ failures (over the last 3 years at most); MTTR = mean downtime;
 * inherent availability Ai = MTBF / (MTBF + MTTR). Likelihood (1–5) from failures per year, raised one step when the
 * service is overdue. Risk = likelihood × criticality on a 5 × 5 matrix.
 */
export function reliability(e: Equipment, today = todayIso()) {
  const win = Math.min(3 * 365, daysBetween(e.inService, today));
  const recent = e.failures.filter((f) => daysBetween(f.date, today) <= win);
  const hours = win * 24, nF = recent.length;
  const mtbf = nF ? hours / nF : NaN, mttr = nF ? recent.reduce((s, f) => s + f.downtime, 0) / nF : 0;
  const ai = nF ? mtbf / (mtbf + mttr) : 1;
  const perYear = win > 0 ? (nF * 365) / win : 0;
  const nextDue = new Date(Date.parse(e.lastService) + e.intervalDays * DAY).toISOString().slice(0, 10);
  const dueIn = daysBetween(today, nextDue);
  let L = perYear === 0 ? 1 : perYear < 0.5 ? 2 : perYear < 1 ? 3 : perYear < 2 ? 4 : 5;
  if (dueIn < 0) L = Math.min(5, L + 1);
  const risk = L * e.criticality;
  return { nF, perYear, mtbf, mttr, ai, nextDue, dueIn, L, risk, band: risk >= 15 ? 'High' : risk >= 8 ? 'Medium' : 'Low', cost: recent.reduce((s, f) => s + f.cost, 0), downtime: recent.reduce((s, f) => s + f.downtime, 0) };
}

/** next NCR number for the year */
export function nextId(s: Store, date = todayIso()) {
  const y = date.slice(0, 4), p = s.settings.prefix || 'NCR';
  const max = s.ncrs.filter((n) => n.id.startsWith(`${p}-${y}-`)).map((n) => +n.id.split('-').pop()!).reduce((a, b) => Math.max(a, b), 0);
  return `${p}-${y}-${String(max + 1).padStart(4, '0')}`;
}
