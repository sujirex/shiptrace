/** Small SVG/HTML charts: monthly bars, c-chart, Pareto, ageing, heat matrix, risk matrix, histogram. One y-axis each. */
import { esc } from './fmt';
import type { ParetoRow } from './qa';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const mlabel = (m: string, withYear = false) => `${MON[+m.slice(5, 7) - 1]}${withYear ? ` ’${m.slice(2, 4)}` : ''}`;
const nice = (max: number) => {
  if (max <= 5) return [0, 1, 2, 3, 4, 5].filter((x) => x <= Math.max(1, Math.ceil(max)));
  const mag = 10 ** Math.floor(Math.log10(max)), st = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map((f) => f * mag).find((x) => max / x <= 6) ?? mag * 10;
  const out: number[] = []; for (let v = 0; v < max + st; v += st) out.push(+v.toFixed(6)); return out;
};

/** grouped monthly bars (e.g. raised vs closed) */
export function groupedBars(labels: string[], series: { name: string; cls: string; values: number[] }[], o: { label: string; W?: number; H?: number; fmt?: (v: number) => string }) {
  const W = o.W ?? 720, H = o.H ?? 240, L = o.fmt ? 54 : 34, R = 10, T = 14, B = 28, n = labels.length, k = series.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values)), ticks = nice(max), top = ticks[ticks.length - 1];
  const X = (i: number) => L + ((W - L - R) * i) / n, bw = Math.max(3, ((W - L - R) / n - 6) / k), Y = (v: number) => H - B - ((H - T - B) * v) / top;
  const g: string[] = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${L - 6}" y="${Y(t) + 4}" class="tick end">${o.fmt ? o.fmt(t) : t}</text>`);
  labels.forEach((lb, i) => {
    series.forEach((s, j) => { const v = s.values[i], x = X(i) + 3 + j * bw, y = Y(v); if (v > 0) g.push(`<path d="M${x},${H - B} V${y + 3} q0,-3 3,-3 h${bw - 8} q3,0 3,3 V${H - B}Z" class="bar ${s.cls}" data-tip="${esc(`${lb}\n${s.name}: ${o.fmt ? o.fmt(v) : v}`)}"/>`); });
    if (n <= 14 || i % 2 === 0) g.push(`<text x="${X(i) + (W - L - R) / n / 2}" y="${H - 9}" class="tick mid">${esc(lb)}</text>`);
  });
  g.push(`<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis"/>`);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.label)}">${g.join('')}</svg>`;
}

/** c-chart with centre line and 3σ limits; signals marked */
export function cChartSvg(labels: string[], counts: number[], cc: { c: number; ucl: number; lcl: number; sig: string[] }, o: { label: string; W?: number; H?: number }) {
  const W = o.W ?? 720, H = o.H ?? 250, L = 34, R = 74, T = 14, B = 28, n = counts.length;
  const max = Math.max(cc.ucl, ...counts) * 1.08, ticks = nice(max), top = ticks[ticks.length - 1];
  const X = (i: number) => L + ((W - L - R) * (i + 0.5)) / n, Y = (v: number) => H - B - ((H - T - B) * v) / top;
  const g: string[] = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${L - 6}" y="${Y(t) + 4}" class="tick end">${t}</text>`);
  const ref = (v: number, lbl: string, cls: string) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="${cls}"/><text x="${W - R + 6}" y="${Y(v) + 4}" class="tick">${lbl} ${v.toFixed(1)}</text>`;
  g.push(ref(cc.ucl, 'UCL', 'ucl'), ref(cc.c, 'c̄', 'cl')); if (cc.lcl > 0) g.push(ref(cc.lcl, 'LCL', 'ucl'));
  g.push(`<path d="${counts.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join('')}" class="ln s-ev"/>`);
  counts.forEach((v, i) => {
    const last = i === n - 1;
    g.push(`<circle cx="${X(i)}" cy="${Y(v)}" r="${cc.sig[i] ? 5.5 : 4}" class="dot ${cc.sig[i] === 'beyond' ? 'sig' : cc.sig[i] === 'run' ? 'run' : 's-ev'}${last ? ' partial' : ''}" data-tip="${esc(`${labels[i]}: ${v} NCRs${cc.sig[i] === 'beyond' ? '\nBeyond control limit' : cc.sig[i] === 'run' ? '\n8 in a row on one side' : ''}${last ? '\nMonth in progress' : ''}`)}"/>`);
    if (n <= 14 || i % 2 === 0) g.push(`<text x="${X(i)}" y="${H - 9}" class="tick mid">${esc(labels[i])}</text>`);
  });
  g.push(`<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis"/>`);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.label)}">${g.join('')}</svg>`;
}

/** Pareto as sorted horizontal bars with share and cumulative share; vital few highlighted */
export function paretoHtml(rows: ParetoRow[], fmt: (n: number) => string = String, link?: (k: string) => string) {
  if (!rows.length) return '<p class="muted">No data.</p>';
  const max = rows[0].n;
  return `<div class="par" role="table" aria-label="Pareto"><div class="par-h" role="row"><span role="columnheader">Category</span><span role="columnheader">Count</span><span role="columnheader" class="r">Share</span><span role="columnheader" class="r">Cum.</span></div>${rows.map((r) => `<div class="par-r${r.vital ? ' vital' : ''}" role="row"><span role="cell" class="pl">${link ? `<a href="${link(r.key)}">${esc(r.key)}</a>` : esc(r.key)}</span><span role="cell" class="pt"><i style="width:${((r.n / max) * 100).toFixed(1)}%"></i><b>${esc(fmt(r.n))}</b></span><span role="cell" class="r mono">${r.share.toFixed(0)} %</span><span role="cell" class="r mono">${r.cum.toFixed(0)} %</span></div>`).join('')}</div>`;
}

/** stacked horizontal bars (rows × parts), parts drawn in the given classes */
export function stackedRows(rows: { label: string; parts: number[] }[], parts: { name: string; cls: string }[], o: { label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.parts.reduce((s, x) => s + x, 0)));
  return `<div class="stk" role="img" aria-label="${esc(o.label)}">${rows.map((r) => { const tot = r.parts.reduce((s, x) => s + x, 0); return `<div class="stk-r"><span class="stk-l">${esc(r.label)}</span><span class="stk-t">${r.parts.map((v, i) => (v ? `<i class="${parts[i].cls}" style="width:${((v / max) * 100).toFixed(2)}%" data-tip="${esc(`${r.label}\n${parts[i].name}: ${v}`)}"></i>` : '')).join('')}</span><b class="mono">${tot}</b></div>`; }).join('')}</div>`;
}

/** sequential heat matrix */
export function heatMatrix(rowsK: string[], colsK: string[], cell: (r: string, c: string) => number, o: { label: string; colLabel?: (c: string) => string; link?: (r: string, c: string) => string }) {
  const vals = rowsK.flatMap((r) => colsK.map((c) => cell(r, c))), max = Math.max(1, ...vals);
  const step = (v: number) => (v === 0 ? 0 : Math.min(6, 1 + Math.floor((v / max) * 5.999)));
  return `<table class="heat"><caption class="sr-only">${esc(o.label)}</caption><thead><tr><th scope="col"><span class="sr-only">Row</span></th>${colsK.map((c) => `<th scope="col">${esc(o.colLabel ? o.colLabel(c) : c)}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${rowsK.map((r) => { const cs = colsK.map((c) => cell(r, c)), tot = cs.reduce((s, x) => s + x, 0); return `<tr><th scope="row">${esc(r)}</th>${cs.map((v, i) => `<td class="h${step(v)}" data-tip="${esc(`${r} · ${colsK[i]}: ${v}`)}">${v ? (o.link ? `<a href="${o.link(r, colsK[i])}">${v}</a>` : v) : ''}</td>`).join('')}<td class="mono tot">${tot}</td></tr>`; }).join('')}</tbody></table>`;
}

/** 5 × 5 risk matrix with items placed by likelihood (x) and consequence (y) */
export function riskMatrix(items: { id: string; label: string; L: number; C: number }[], o: { label: string }) {
  const S = 64, P = 46, W = P + S * 5 + 8, H = S * 5 + 40;
  const band = (r: number) => (r >= 15 ? 'rk-h' : r >= 8 ? 'rk-m' : 'rk-l');
  const g: string[] = [];
  for (let c = 1; c <= 5; c++) for (let l = 1; l <= 5; l++) g.push(`<rect x="${P + (l - 1) * S}" y="${(5 - c) * S}" width="${S - 2}" height="${S - 2}" rx="6" class="${band(l * c)}"/>`);
  const cells = new Map<string, typeof items>();
  for (const it of items) { const k = `${it.L},${it.C}`; cells.set(k, [...(cells.get(k) ?? []), it]); }
  for (const [k, list] of cells) {
    const [l, c] = k.split(',').map(Number);
    list.forEach((it, i) => { const x = P + (l - 1) * S + 12 + (i % 3) * 18, y = (5 - c) * S + 14 + Math.floor(i / 3) * 18; g.push(`<a href="#${esc(it.id)}" aria-label="${esc(`${it.id.replace(/^E0?/, '')} ${it.label.replace(/\n/g, ', ')}`)}"><circle cx="${x}" cy="${y}" r="8" class="rk-dot" data-tip="${esc(it.label)}"/><text x="${x}" y="${y + 3.5}" class="rk-t">${esc(it.id.replace(/^E0?/, ''))}</text></a>`); });
  }
  for (let i = 1; i <= 5; i++) { g.push(`<text x="${P + (i - 0.5) * S}" y="${5 * S + 16}" class="tick mid">${i}</text>`, `<text x="${P - 10}" y="${(5 - i + 0.5) * S + 4}" class="tick end">${i}</text>`); }
  g.push(`<text x="${P + 2.5 * S}" y="${5 * S + 34}" class="cap mid">Likelihood →</text>`, `<text x="12" y="${2.5 * S}" class="cap mid" transform="rotate(-90 12 ${2.5 * S})">Consequence →</text>`);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg rmx" role="group" aria-label="${esc(o.label)}">${g.join('')}</svg>`;
}

/** histogram of readings with vertical reference lines */
export function histogram(values: number[], refs: { v: number; label: string; cls: string }[], o: { label: string; unit: string; W?: number; H?: number }) {
  const W = o.W ?? 640, H = o.H ?? 220, L = 30, R = 12, T = 22, B = 30;
  if (!values.length) return '';
  const lo = Math.min(...values, ...refs.map((r) => r.v)) * 0.95, hi = Math.max(...values, ...refs.map((r) => r.v)) * 1.05;
  const bins = Math.min(24, Math.max(6, Math.round(Math.sqrt(values.length) * 2))), bwv = (hi - lo) / bins, cnt = new Array(bins).fill(0);
  for (const v of values) cnt[Math.min(bins - 1, Math.floor((v - lo) / bwv))]++;
  const max = Math.max(...cnt), ticks = nice(max), top = ticks[ticks.length - 1];
  const X = (v: number) => L + ((W - L - R) * (v - lo)) / (hi - lo), Y = (c: number) => H - B - ((H - T - B) * c) / top;
  const g: string[] = ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="grid"/><text x="${L - 6}" y="${Y(t) + 4}" class="tick end">${t}</text>`);
  cnt.forEach((c, i) => { if (c) { const x0 = X(lo + i * bwv) + 1, x1 = X(lo + (i + 1) * bwv) - 1; g.push(`<rect x="${x0}" y="${Y(c)}" width="${Math.max(1, x1 - x0)}" height="${H - B - Y(c)}" rx="2" class="bar" data-tip="${esc(`${Math.round(lo + i * bwv)}–${Math.round(lo + (i + 1) * bwv)} ${o.unit}: ${c}`)}"/>`); } });
  refs.forEach((r, i) => g.push(`<line x1="${X(r.v)}" x2="${X(r.v)}" y1="${T - 6}" y2="${H - B}" class="${r.cls}"/><text x="${X(r.v) + 4}" y="${T - 8 + (i % 2) * 11}" class="tick ${r.cls}-t">${esc(r.label)}</text>`));
  const axt = nice(hi - lo).length;
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5; g.push(`<text x="${X(v)}" y="${H - 10}" class="tick mid">${Math.round(v)}</text>`); }
  void axt;
  g.push(`<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis"/>`);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(o.label)}">${g.join('')}</svg>`;
}
