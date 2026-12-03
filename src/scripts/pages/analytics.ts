/** Analytics: c-chart, Pareto by any dimension, department × category heat map, time to close, cost trend, escape rate. */
import type { NCR } from '../../lib/types';
import { load } from '../store';
import { monthly, cChart, pareto, ttcBy, costOf, daysBetween, todayIso, patterns, SEV_W } from '../../lib/qa';
import { CATEGORIES, CAT_SHORT, DEPARTMENTS } from '../../lib/catalog';
import { cChartSvg, paretoHtml, heatMatrix, groupedBars, mlabel } from '../../lib/charts';
import { esc } from '../../lib/fmt';
import { money, vesselSeg, vName, demoBanner } from '../common';
import { $ } from '../ui';

let ves = '', span = 18, dim = 'category', weight = 'count';
const DIMS: [string, string, (n: NCR) => string | undefined][] = [
  ['category', 'Category', (n) => n.category], ['subtype', 'Defect type', (n) => n.subtype ?? n.category], ['root', 'Root cause (6M)', (n) => n.rootCat],
  ['dept', 'Department', (n) => n.department], ['block', 'Block', (n) => (n.block ? `${n.block} · ${vName(n.vessel).split(' ').slice(-2).join(' ')}` : undefined)], ['source', 'Found by', (n) => n.source],
];
const TARGET = { Critical: 5, Major: 14, Minor: 21 };

function render() {
  const s = load(), today = todayIso();
  const all = s.ncrs.filter((n) => n.stage !== 'Cancelled' && (!ves || n.vessel === ves));
  const inSpan = all.filter((n) => daysBetween(n.raisedDate, today) <= span * 30.5);
  const mo = monthly(all, span), counts = mo.map((m) => m.raised), cc = cChart(counts);
  const labels = mo.map((m, i) => mlabel(m.m, i === 0 || m.m.endsWith('-01')));
  const sigs = cc.sig.map((x, i) => (x ? `${mlabel(mo[i].m, true)} (${x === 'beyond' ? 'beyond limit' : 'run of 8'})` : '')).filter(Boolean);
  const d = DIMS.find((x) => x[0] === dim)!;
  const w = weight === 'cost' ? costOf : weight === 'sev' ? (n: NCR) => SEV_W[n.severity] : () => 1;
  const par = pareto(inSpan, d[2], w);
  const ttc = ttcBy(inSpan), tot = inSpan.reduce((t, n) => t + costOf(n), 0);
  const escaped = inSpan.filter((n) => ['Class survey', 'Owner inspection', 'Sea / dock trial'].includes(n.source)).length;
  const pats = patterns(inSpan), inPat = new Set(pats.flatMap((p) => p.ids));
  const cats = CATEGORIES.filter((c) => inSpan.some((n) => n.category === c)), depts = DEPARTMENTS.filter((x) => inSpan.some((n) => n.department === x));
  $('#app').innerHTML = `${demoBanner()}<div class="filters">${vesselSeg(ves)}<div class="seg" role="group" aria-label="Period">${[[12, '12 months'], [18, '18 months'], [24, '24 months']].map(([m, l]) => `<button type="button" data-span="${m}" aria-pressed="${span === m}">${l}</button>`).join('')}</div><span class="count">${inSpan.length} NCRs in period</span></div>
  <div class="grid g4">
    <div class="kpi"><span>Cost of poor quality</span><strong>${money(tot)}</strong><small>${inSpan.length ? money(tot / inSpan.length) : '—'} per NCR</small></div>
    <div class="kpi ${escaped / Math.max(1, inSpan.length) > 0.2 ? 'warn' : ''}"><span>Escape rate</span><strong>${inSpan.length ? Math.round((escaped / inSpan.length) * 100) : 0} %</strong><small>found by class, owner or on trials, not by yard QA</small></div>
    <div class="kpi ${inPat.size / Math.max(1, inSpan.length) > 0.4 ? 'warn' : ''}"><span>Repeat defects</span><strong>${inSpan.length ? Math.round((inPat.size / inSpan.length) * 100) : 0} %</strong><small>defect type seen 3 or more times in 12 months</small></div>
    <div class="kpi"><span>Process signal</span><strong>${sigs.length ? sigs.length : 'None'}</strong><small>${sigs.length ? 'months outside normal variation' : 'monthly count within control limits'}</small></div>
  </div>
  <section class="card"><div class="ch"><h2>NCRs raised per month — c-chart</h2><div class="r legend"><span class="lg"><i class="sw" style="color:var(--fail);border-top-style:dashed"></i>Control limits (c̄ ± 3√c̄)</span><span class="lg"><i class="sw-box" style="background:var(--fail);border-radius:50%"></i>Beyond limit</span><span class="lg"><i class="sw-box" style="background:var(--warn);border-radius:50%"></i>Run of 8</span></div></div>
    ${cChartSvg(labels, counts, cc, { label: 'Control chart of monthly NCR count', W: 1100, H: 300 })}
    <p class="fine">${sigs.length ? `Special-cause signals: ${esc(sigs.join(', '))}. Look for what changed then — a new sub-contractor, a new block type, a new inspector.` : `All months sit within the limits: the variation is common-cause. Fewer NCRs needs a change to the process, not a reaction to single months.`} Limits are set from completed months; the current month is shown faded.</p></section>
  <div class="grid g2">
    <section class="card"><div class="ch"><h2>Pareto</h2><div class="r"><select data-dim aria-label="Group by">${DIMS.map(([k, l]) => `<option value="${k}"${k === dim ? ' selected' : ''}>${l}</option>`).join('')}</select><select data-w aria-label="Weight">${[['count', 'Count'], ['sev', 'Severity-weighted'], ['cost', 'Cost']].map(([k, l]) => `<option value="${k}"${k === weight ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
      ${paretoHtml(par.slice(0, 14), weight === 'cost' ? (x) => money(x) : (x) => String(Math.round(x)))}${par.length > 14 ? `<p class="fine">${par.length - 14} more not shown.</p>` : ''}</section>
    <section class="card"><h2>Department × category</h2><div class="scroll-x" data-label="Department by category">${heatMatrix(depts, cats, (r, c) => inSpan.filter((n) => n.department === r && n.category === c).length, { label: 'NCR count by department and category', colLabel: (c) => CAT_SHORT[c as keyof typeof CAT_SHORT] ?? c, link: (r, c) => `/ncr/?dept=${encodeURIComponent(r)}&cat=${encodeURIComponent(c)}${ves ? `&v=${ves}` : ''}` })}</div>
      <p class="fine">Darker cells have more NCRs. Click a number to open those NCRs.</p></section>
  </div>
  <div class="grid g2">
    <section class="card"><h2>Time to close</h2><div class="tw"><table class="t"><thead><tr><th scope="col">Severity</th><th scope="col" class="n">Closed</th><th scope="col" class="n">Median</th><th scope="col" class="n">80 % within</th><th scope="col" class="n">Target</th></tr></thead><tbody>${ttc.map((r) => `<tr><th scope="row">${r.s}</th><td class="n">${r.n}</td><td class="n">${isFinite(r.median) ? r.median + ' d' : '—'}</td><td class="n ${r.p80 > TARGET[r.s as keyof typeof TARGET] ? 'od' : ''}">${isFinite(r.p80) ? r.p80 + ' d' : '—'}</td><td class="n">${TARGET[r.s as keyof typeof TARGET]} d</td></tr>`).join('')}</tbody></table></div>
      <p class="fine">Targets are the defaults ShipTrace proposes when an NCR is raised. Red means fewer than 80 % close within the target.</p></section>
    <section class="card"><div class="ch"><h2>Rework cost per month</h2></div>${groupedBars(labels, [{ name: 'Cost', cls: 's-cost', values: mo.map((m) => Math.round(m.cost)) }], { label: 'Rework cost per month', fmt: (v) => money(v) })}
      <p class="fine">Cost is booked in the month the NCR was raised: labour × rate + material + other.</p></section>
  </div>`;
}
export function init() {
  render(); addEventListener('st:data', render);
  const app = $('#app');
  app.addEventListener('click', (e) => { const el = e.target as HTMLElement; const v = el.closest<HTMLElement>('[data-ves]'); if (v) { ves = v.dataset.ves!; render(); } const sp = el.closest<HTMLElement>('[data-span]'); if (sp) { span = +sp.dataset.span!; render(); } });
  app.addEventListener('change', (e) => { const el = e.target as HTMLSelectElement; if (el.matches('[data-dim]')) { dim = el.value; render(); } if (el.matches('[data-w]')) { weight = el.value; render(); } });
}
