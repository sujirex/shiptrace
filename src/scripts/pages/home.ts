/** Dashboard: KPIs, monthly flow, ageing, Pareto, hull map, items needing attention, active patterns. */
import { load } from '../store';
import { kpis, monthly, ageing, pareto, patterns, blockRisk, isOpen, isOverdue, daysBetween, todayIso, costOf } from '../../lib/qa';
import { groupedBars, stackedRows, paretoHtml, mlabel } from '../../lib/charts';
import { hullProfile } from '../../lib/hull';
import { esc } from '../../lib/fmt';
import { demoBanner, vesselSeg, money, ncrLink, sevChip, vName } from '../common';
import { $ } from '../ui';

let ves = '', mapV = '';
function render() {
  const s = load(), all = s.ncrs.filter((n) => n.stage !== 'Cancelled'), ncrs = ves ? all.filter((n) => n.vessel === ves) : all, today = todayIso();
  const k = kpis(ncrs), mo = monthly(ncrs, 12), ag = ageing(ncrs), par = pareto(ncrs, (n) => n.category);
  const yrCost = ncrs.filter((n) => daysBetween(n.raisedDate, today) <= 365).reduce((t, n) => t + costOf(n), 0);
  const v = s.vessels.find((x) => x.id === ves) ?? s.vessels.find((x) => x.id === all[0]?.vessel) ?? s.vessels[0];
  mapV = v?.id ?? '';
  const attention = ncrs.filter(isOpen).filter((n) => isOverdue(n) || n.severity === 'Critical' || n.classHold).sort((a, b) => a.targetDate.localeCompare(b.targetDate)).slice(0, 8);
  const pats = patterns(ncrs).filter((p) => p.active).slice(0, 3);
  $('#app').innerHTML = `${demoBanner()}
  <div class="ch"><div class="r" style="margin-left:0">${vesselSeg(ves)}</div></div>
  <div class="grid g4 kpis6">
    <div class="kpi"><span>Open NCRs</span><strong>${k.open}</strong><small>${k.critical} critical · ${k.classHolds} class hold${k.classHolds === 1 ? '' : 's'}</small></div>
    <div class="kpi ${k.overdue ? 'bad' : 'good'}"><span>Overdue</span><strong>${k.overdue}</strong><small>past target date</small></div>
    <div class="kpi"><span>Closed on time</span><strong>${isFinite(k.onTime) ? Math.round(k.onTime) + ' %' : '—'}</strong><small>of ${k.closed} closed</small></div>
    <div class="kpi"><span>Median days to close</span><strong>${isFinite(k.medianTtc) ? k.medianTtc : '—'}</strong><small>mean ${isFinite(k.mttc) ? k.mttc.toFixed(0) : '—'} d</small></div>
    <div class="kpi"><span>Last 30 days</span><strong>+${k.raised30} / −${k.closed30}</strong><small>raised / closed</small></div>
    <div class="kpi"><span>Cost of poor quality</span><strong>${money(yrCost)}</strong><small>rework, last 12 months</small></div>
  </div>
  <div class="grid g21">
    <section class="card"><div class="ch"><h2>NCRs raised and closed per month</h2><div class="r legend"><span class="lg"><i class="sw-box k-raised"></i>Raised</span><span class="lg"><i class="sw-box k-closed"></i>Closed</span></div></div>
      ${groupedBars(mo.map((m, i) => mlabel(m.m, i === 0 || m.m.endsWith('-01'))), [{ name: 'Raised', cls: 's-raised', values: mo.map((m) => m.raised) }, { name: 'Closed', cls: 's-closed', values: mo.map((m) => m.closed) }], { label: 'NCRs raised and closed per month, last 12 months' })}
      <p class="fine">When raised stays above closed, the open backlog grows. <a href="/analytics/">Control chart and trends</a></p></section>
    <section class="card"><div class="ch"><h2>Age of open NCRs</h2></div>
      <div class="legend"><span class="lg"><i class="sw-box k-crit"></i>Critical</span><span class="lg"><i class="sw-box k-maj"></i>Major</span><span class="lg"><i class="sw-box k-min"></i>Minor</span></div>
      ${stackedRows(ag.map((b) => ({ label: b.k, parts: [b.Critical, b.Major, b.Minor] })), [{ name: 'Critical', cls: 'k-crit' }, { name: 'Major', cls: 'k-maj' }, { name: 'Minor', cls: 'k-min' }], { label: 'Open NCRs by age and severity' })}
      <p class="fine">Anything over 30 days should have a dated plan or a concession.</p></section>
  </div>
  <div class="grid g2">
    <section class="card"><div class="ch"><h2>Where the problems are</h2><small class="muted">by category · vital few highlighted</small></div>${paretoHtml(par, String, (c) => `/ncr/?cat=${encodeURIComponent(c)}${ves ? `&v=${ves}` : ''}`)}
      <p class="fine">The highlighted categories cause about 80 % of NCRs; start corrective work there.</p></section>
    <section class="card"><div class="ch"><h2>Hull defect map <small>${esc(v?.name ?? '')}</small></h2><div class="r"><a class="btn sm" href="/hull/${v ? `?v=${v.id}` : ''}">Open map</a></div></div>
      ${v ? hullProfile(v, { score: blockRisk(all, v.id), label: `Defect density by block, ${v.name}`, compact: true, W: 640 }) : '<p class="empty">Add a vessel in settings.</p>'}
      <p class="fine">Darker blocks have more, more severe and more recent NCRs.</p></section>
  </div>
  <div class="grid g2">
    <section class="card"><div class="ch"><h2>Needs attention</h2><div class="r"><a class="btn sm" href="/ncr/?open=1&sort=target">All open</a></div></div>
      ${attention.length ? `<ul class="alerts">${attention.map((n) => `<li class="${isOverdue(n) ? 'bad' : 'warn'}"><a href="${ncrLink(n)}"><span class="mono">${esc(n.id)}</span> ${sevChip(n.severity)} <span style="flex:1;min-width:0">${esc(n.subtype ?? n.category)} · ${esc(vName(n.vessel))}</span><span class="muted mono">${isOverdue(n) ? `${daysBetween(n.targetDate, today)} d late` : `due ${esc(n.targetDate.slice(5))}`}</span></a></li>`).join('')}</ul>` : '<p class="empty">Nothing overdue or critical.</p>'}</section>
    <section class="card"><div class="ch"><h2>Recurring defects</h2><div class="r"><a class="btn sm" href="/lessons/">All patterns</a></div></div>
      ${pats.length ? pats.map((p) => `<div class="lesson" style="border-left-color:var(--fail)"><b>${esc(p.subtype || p.category)}</b> — ${p.n} times on ${p.vessels.length} vessel${p.vessels.length > 1 ? 's' : ''}, last ${esc(p.last)}${p.cause ? `; usual cause: ${esc(p.cause)}` : ''}.${p.lessons[0] ? `<br><span class="muted">${esc(p.lessons[0])}</span>` : ''}</div>`).join('') : '<p class="empty">No defect has repeated in the last 90 days.</p>'}</section>
  </div>`;
}
export function init() {
  render(); addEventListener('st:data', render);
  document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ves]'); if (b) { ves = b.dataset.ves!; render(); } const blk = (e.target as HTMLElement).closest<HTMLElement>('[data-block]'); if (blk) location.href = `/ncr/?v=${mapV}&block=${encodeURIComponent(blk.dataset.block!)}`; });
}
