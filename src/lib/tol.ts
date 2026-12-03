/**
 * Acceptance checks used in hull and outfitting inspection.
 *  - ISO 5817 quality levels B / C / D for common weld imperfections, material thickness t > 3 mm.
 *  - IACS Recommendation No. 47 (Shipbuilding and Repair Quality Standard), Part A: alignment, edge gaps, undercut, fairness.
 *  - Coating dry film thickness: IMO PSPC (MSC.215(82)) 90/10 rule and ISO 19840 80/20 rule.
 * These are screening aids. The governing values are the edition of each standard named in the contract or class approval.
 */

export type Level = 'B' | 'C' | 'D';
export interface Imperfection {
  code: string; name: string; inputs: ('t' | 'b' | 'a' | 's')[]; note?: string;
  /** limit in mm for each level; null = not permitted; Infinity = no limit */
  limit: (p: { t: number; b: number; a: number; s: number }) => Record<Level, number | null>;
  measure: string;
}
const cap = (v: number, max: number) => Math.min(v, max);
export const ISO5817: Imperfection[] = [
  { code: '100', name: 'Crack', inputs: [], measure: 'any', limit: () => ({ D: null, C: null, B: null }) },
  { code: '104', name: 'Crater crack', inputs: [], measure: 'any', limit: () => ({ D: null, C: null, B: null }) },
  { code: '401', name: 'Lack of fusion (surface)', inputs: [], measure: 'any', limit: () => ({ D: null, C: null, B: null }) },
  { code: '510', name: 'Burn through', inputs: [], measure: 'any', limit: () => ({ D: null, C: null, B: null }) },
  { code: '2017', name: 'Surface pore', inputs: ['s'], measure: 'pore diameter d', note: 's = butt weld thickness or fillet throat a', limit: ({ s }) => ({ D: cap(0.3 * s, 3), C: cap(0.2 * s, 2), B: null }) },
  { code: '2025', name: 'End crater pipe', inputs: ['t'], measure: 'depth h', limit: ({ t }) => ({ D: cap(0.2 * t, 2), C: cap(0.1 * t, 1), B: null }) },
  { code: '4021', name: 'Incomplete root penetration', inputs: ['t'], measure: 'depth h (short imperfections only)', limit: ({ t }) => ({ D: cap(0.2 * t, 2), C: null, B: null }) },
  { code: '5011', name: 'Undercut', inputs: ['t'], measure: 'depth h', note: 'Smooth transition required', limit: ({ t }) => ({ D: cap(0.2 * t, 1), C: cap(0.1 * t, 0.5), B: cap(0.05 * t, 0.5) }) },
  { code: '502', name: 'Excess weld metal (butt)', inputs: ['b'], measure: 'height h', note: 'b = width of the weld face', limit: ({ b }) => ({ D: cap(1 + 0.25 * b, 10), C: cap(1 + 0.15 * b, 7), B: cap(1 + 0.1 * b, 5) }) },
  { code: '503', name: 'Excessive convexity (fillet)', inputs: ['b'], measure: 'height h', note: 'b = width of the weld face', limit: ({ b }) => ({ D: cap(1 + 0.25 * b, 5), C: cap(1 + 0.15 * b, 4), B: cap(1 + 0.1 * b, 3) }) },
  { code: '504', name: 'Excess penetration', inputs: ['b'], measure: 'height h', note: 'b = width of the root bead', limit: ({ b }) => ({ D: cap(1 + 1.0 * b, 5), C: cap(1 + 0.6 * b, 4), B: cap(1 + 0.2 * b, 3) }) },
  { code: '506', name: 'Overlap', inputs: ['b'], measure: 'length h', limit: ({ b }) => ({ D: 0.2 * b, C: null, B: null }) },
  { code: '507', name: 'Linear misalignment (plates, longitudinal welds)', inputs: ['t'], measure: 'misalignment h', limit: ({ t }) => ({ D: cap(0.25 * t, 5), C: cap(0.15 * t, 4), B: cap(0.1 * t, 3) }) },
  { code: '511', name: 'Incompletely filled groove', inputs: ['t'], measure: 'depth h (short imperfections)', limit: ({ t }) => ({ D: cap(0.25 * t, 2), C: cap(0.1 * t, 1), B: cap(0.05 * t, 0.5) }) },
  { code: '512', name: 'Excessive asymmetry of fillet weld', inputs: ['a'], measure: 'leg difference h', limit: ({ a }) => ({ D: 2 + 0.2 * a, C: 2 + 0.15 * a, B: 1.5 + 0.15 * a }) },
  { code: '515', name: 'Root concavity', inputs: ['t'], measure: 'depth h (short imperfections)', limit: ({ t }) => ({ D: cap(0.2 * t, 2), C: cap(0.1 * t, 1), B: cap(0.05 * t, 0.5) }) },
  { code: '5213', name: 'Insufficient throat thickness', inputs: ['a'], measure: 'shortfall h (short imperfections)', limit: ({ a }) => ({ D: cap(0.3 + 0.1 * a, 2), C: cap(0.3 + 0.1 * a, 1), B: null }) },
  { code: '5214', name: 'Excessive throat thickness', inputs: ['a'], measure: 'excess h', limit: ({ a }) => ({ D: Infinity, C: cap(1 + 0.2 * a, 4), B: cap(1 + 0.15 * a, 3) }) },
  { code: '601', name: 'Stray arc', inputs: [], measure: 'any', note: 'Level D: permitted if the properties of the parent metal are not affected', limit: () => ({ D: Infinity, C: null, B: null }) },
];
/** which levels a measured value satisfies */
export function check5817(imp: Imperfection, p: { t: number; b: number; a: number; s: number }, h: number) {
  const L = imp.limit(p);
  return (['B', 'C', 'D'] as Level[]).map((lv) => ({ lv, limit: L[lv], ok: L[lv] === null ? false : h <= (L[lv] as number) + 1e-9 }));
}

/* ───────── IACS Rec. 47 Part A ───────── */
export type Member = 'strength' | 'other';
/** butt joint misalignment, Table 7.1: a ≤ 0.15 t (strength) / 0.2 t (other), max 4.0 mm; t = lesser thickness. Remedial Table 9.1 */
export function buttMisalign(t: number, a: number, m: Member) {
  const std = Math.min(m === 'strength' ? 0.15 * t : 0.2 * t, 4);
  return { std, ok: a <= std + 1e-9, remedy: a <= std ? 'Within standard.' : 'Release the joint and re-align before welding (Table 9.1).' };
}
/** cruciform joint misalignment, Table 7.1: a ≤ t1/3 (strength) / t1/2 (other). Remedial Table 9.1 */
export function cruciform(t1: number, a: number, m: Member) {
  const std = m === 'strength' ? t1 / 3 : t1 / 2;
  if (a <= std) return { std, ok: true, remedy: 'Within standard.' };
  if (m === 'strength' && a <= t1 / 2) return { std, ok: false, remedy: 'Increase the fillet throat by 10 % (Table 9.1).' };
  return { std, ok: false, remedy: `Release and re-align over a length of at least ${m === 'strength' ? 50 : 30} × a = ${Math.round((m === 'strength' ? 50 : 30) * a)} mm (Table 9.1).` };
}
/** undercut, Table 8.5 standard: butt (strength) 0.5 mm, butt (other) and fillet 0.8 mm. Remedial Table 9.9 */
export function undercut(d: number, kind: 'butt-strength' | 'butt-other' | 'fillet') {
  const std = kind === 'butt-strength' ? 0.5 : 0.8;
  return { std, ok: d <= std, remedy: d <= std ? 'Within standard.' : d <= 1 ? 'Grind smooth locally, or fill by welding (Table 9.9).' : 'Fill by welding (Table 9.9).' };
}
/** plate edge gap. Butt (manual, square / bevel / vee without backing): standard ≤ 3, limit 5 (Tables 8.1–8.2). Tee fillet: standard ≤ 2, limit 3 (Table 8.3). Remedials Tables 9.4–9.6 */
export function edgeGap(g: number, kind: 'butt' | 'fillet', t: number) {
  if (kind === 'butt') {
    const std = 3, lim = 5;
    const remedy = g <= lim ? 'Acceptable.' : g <= Math.min(25, 1.5 * t) ? 'Build up the edge by welding (max 0.5 t per side for single bevel), then re-prepare (Tables 9.4–9.5).' : 'Fit an insert plate, minimum 300 × 300 mm (Tables 9.4–9.5).';
    return { std, lim, ok: g <= std, okLimit: g <= lim, remedy };
  }
  const std = 2, lim = 3;
  const remedy = g <= lim ? 'Acceptable.' : g <= 5 ? `Increase the fillet leg to rule leg + (G − 2) = rule leg + ${(g - 2).toFixed(1)} mm (Table 9.6).` : g <= Math.min(16, 1.5 * t) ? 'Chamfer 30–45° and build up by welding, then re-fit (Table 9.6).' : 'Fit an insert plate, minimum 300 mm wide (Table 9.6).';
  return { std, lim, ok: g <= std, okLimit: g <= lim, remedy };
}
/** fairness of plating between frames, Table 6.10 (standard / limit, mm) */
export const FAIRNESS: [string, number, number][] = [
  ['Shell, parallel part', 4, 8], ['Shell, fore and aft part', 5, 8], ['Tank top', 4, 8], ['Bulkheads (long., trans., swash)', 6, 8],
  ['Strength deck, parallel part', 4, 8], ['Strength deck, fore and aft part', 6, 9], ['Strength deck, covered part', 7, 9],
];

/* ───────── coating DFT ───────── */
export interface DftResult { n: number; mean: number; min: number; max: number; sd: number; below: number; belowFrac: number; under: number; over: number; pass: boolean; checks: { text: string; ok: boolean }[] }
/**
 * PSPC 90/10: at least 90 % of readings ≥ NDFT and none of the rest below 0.9 × NDFT.
 * ISO 19840 80/20: mean ≥ NDFT, every reading ≥ 0.8 × NDFT, readings between 0.8 and 1.0 × NDFT no more than 20 %.
 * Both: no reading above the maximum DFT.
 */
export function dftCheck(readings: number[], ndft: number, rule: '90/10' | '80/20', max: number): DftResult {
  const r = readings.filter((x) => isFinite(x) && x > 0), n = r.length;
  const mean = n ? r.reduce((s, x) => s + x, 0) / n : NaN, sd = n > 1 ? Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0;
  const lowF = rule === '90/10' ? 0.9 : 0.8, allowed = rule === '90/10' ? 0.1 : 0.2;
  const below = r.filter((x) => x < ndft).length, under = r.filter((x) => x < lowF * ndft).length, over = r.filter((x) => x > max).length;
  const checks = rule === '90/10'
    ? [{ text: `At least 90 % of readings ≥ ${ndft} µm`, ok: below / n <= allowed + 1e-9 }, { text: `No reading below ${Math.round(lowF * ndft)} µm (0.9 × NDFT)`, ok: under === 0 }, { text: `No reading above ${max} µm`, ok: over === 0 }]
    : [{ text: `Mean ≥ ${ndft} µm`, ok: mean >= ndft }, { text: `No reading below ${Math.round(lowF * ndft)} µm (0.8 × NDFT)`, ok: under === 0 }, { text: `Readings below ${ndft} µm no more than 20 %`, ok: below / n <= allowed + 1e-9 }, { text: `No reading above ${max} µm`, ok: over === 0 }];
  return { n, mean, min: n ? Math.min(...r) : NaN, max: n ? Math.max(...r) : NaN, sd, below, belowFrac: n ? below / n : 0, under, over, pass: n > 0 && checks.every((c) => c.ok), checks };
}
