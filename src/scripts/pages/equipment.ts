/** Yard equipment risk: reliability figures, service status and a 5 × 5 risk matrix; add, edit and log failures. */
import type { Equipment } from '../../lib/types';
import { load, upsertEquipment, deleteEquipment } from '../store';
import { reliability, todayIso } from '../../lib/qa';
import { riskMatrix } from '../../lib/charts';
import { esc } from '../../lib/fmt';
import { money, demoBanner } from '../common';
import { $, openDrawer, formVals, opt, toast } from '../ui';

const CRIT = ['', '1 — Negligible', '2 — Minor delay', '3 — Production stops in one area', '4 — Stops a critical path or a quality process', '5 — Safety risk or stops the yard'];
function render() {
  const s = load(), today = todayIso();
  const rows = s.equipment.map((e) => ({ e, r: reliability(e, today) })).sort((a, b) => b.r.risk - a.r.risk);
  const high = rows.filter((x) => x.r.band === 'High').length, due = rows.filter((x) => x.r.dueIn < 0).length;
  $('#app').innerHTML = `${demoBanner()}<div class="grid g4">
    <div class="kpi ${high ? 'bad' : 'good'}"><span>High risk</span><strong>${high}</strong><small>risk score 15 or more</small></div>
    <div class="kpi ${due ? 'warn' : 'good'}"><span>Service overdue</span><strong>${due}</strong><small>of ${rows.length} items</small></div>
    <div class="kpi"><span>Downtime, 3 years</span><strong>${rows.reduce((t, x) => t + x.r.downtime, 0)} h</strong><small>${rows.reduce((t, x) => t + x.r.nF, 0)} failures</small></div>
    <div class="kpi"><span>Repair cost, 3 years</span><strong>${money(rows.reduce((t, x) => t + x.r.cost, 0))}</strong><small>logged failures</small></div></div>
  <div class="grid g12">
    <section class="card"><h2>Risk matrix</h2>${riskMatrix(rows.map((x) => ({ id: x.e.id, label: `${x.e.tag} ${x.e.name}\nLikelihood ${x.r.L} × consequence ${x.e.criticality} = ${x.r.risk}`, L: x.r.L, C: x.e.criticality })), { label: 'Equipment risk matrix, likelihood by consequence' })}
      <p class="fine">Likelihood from failures per year (none 1, &lt; 0.5 → 2, &lt; 1 → 3, &lt; 2 → 4, more → 5), one step higher when service is overdue. Consequence is set per item.</p></section>
    <section class="card"><div class="ch"><h2>Equipment</h2><div class="r"><button type="button" class="btn sm primary" data-add>Add equipment</button></div></div>
      <div class="tw"><table class="t"><thead><tr><th scope="col">#</th><th scope="col">Equipment</th><th scope="col" class="n">Risk</th><th scope="col" class="n">MTBF</th><th scope="col" class="n">MTTR</th><th scope="col" class="n">Avail.</th><th scope="col">Next service</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
      ${rows.map(({ e, r }) => `<tr id="${esc(e.id)}"><td class="mono">${esc(e.id.replace(/^E0?/, ''))}</td><td><span class="nm">${esc(e.name)}</span><span class="sub">${esc(e.tag)} · ${esc(e.area)} · ${esc(e.system)}</span></td>
        <td class="n"><span class="chip ${r.band === 'High' ? 'bad' : r.band === 'Medium' ? 'warn' : 'ok'}">${r.risk}</span></td>
        <td class="n">${isFinite(r.mtbf) ? Math.round(r.mtbf / 24) + ' d' : '—'}</td><td class="n">${r.nF ? r.mttr.toFixed(1) + ' h' : '—'}</td><td class="n">${r.nF ? (r.ai * 100).toFixed(2) : '100'} %</td>
        <td class="d"><span class="mono">${esc(r.nextDue)}</span><span class="sub ${r.dueIn < 0 ? 'od' : ''}">${r.dueIn < 0 ? `${-r.dueIn} d overdue` : `in ${r.dueIn} d`}</span></td>
        <td><button type="button" class="btn sm" data-fail="${esc(e.id)}">Log failure</button> <button type="button" class="btn sm" data-edit="${esc(e.id)}">Edit</button></td></tr>`).join('')}</tbody></table></div>
      <p class="fine">MTBF = time in service (up to 3 years) ÷ failures; MTTR = mean downtime per failure; availability Ai = MTBF ÷ (MTBF + MTTR). Yard equipment matters to quality: a failed dehumidifier or a drifting test gauge shows up later as NCRs under Machine or Measurement.</p></section>
  </div>
  <section class="card"><h2>Failure log</h2><ul class="list">${s.equipment.flatMap((e) => e.failures.map((f) => ({ e, f }))).sort((a, b) => b.f.date.localeCompare(a.f.date)).map(({ e, f }) => `<li><span class="when">${esc(f.date)}</span><span style="flex:1"><b>${esc(e.tag)}</b> ${esc(f.text)}</span><span class="mono muted">${f.downtime} h · ${money(f.cost)}</span></li>`).join('') || '<li class="empty">No failures logged.</li>'}</ul></section>`;
}
function edit(e?: Equipment) {
  const x: Equipment = e ?? { id: `E${String(load().equipment.length + 1).padStart(2, '0')}`, area: '', tag: '', name: '', system: '', criticality: 3, inService: todayIso(), lastService: todayIso(), intervalDays: 90, failures: [] };
  const i = (k: string, l: string, v: unknown, t = 'text') => `<label class="f">${l}<input type="${t}" name="${k}" value="${esc(v ?? '')}" /></label>`;
  openDrawer({
    title: e ? `Edit ${e.tag}` : 'Add equipment', body: `<div class="fgrid">${i('tag', 'Tag *', x.tag)}${i('name', 'Name *', x.name)}${i('area', 'Area', x.area)}${i('system', 'System', x.system)}${i('inService', 'In service since', x.inService, 'date')}${i('lastService', 'Last service', x.lastService, 'date')}${i('intervalDays', 'Service interval (days)', x.intervalDays, 'number')}</div>
      <label class="f">Consequence of failure<select name="criticality">${[1, 2, 3, 4, 5].map((c) => opt(String(c), CRIT[c], x.criticality)).join('')}</select></label><label class="f">Notes<textarea name="notes">${esc(x.notes ?? '')}</textarea></label>`,
    onSave: (form) => { const f = formVals(form); if (!f.tag || !f.name) return 'Tag and name are required.'; upsertEquipment({ ...x, ...f, intervalDays: +f.intervalDays || 90, criticality: +f.criticality as Equipment['criticality'] }); toast('Saved'); },
    onDelete: e ? () => { if (!confirm(`Delete ${e.tag}?`)) return false; deleteEquipment(e.id); } : undefined,
  });
}
function logFail(e: Equipment) {
  openDrawer({
    title: `Log failure: ${e.tag}`, body: `<div class="fgrid"><label class="f">Date<input type="date" name="date" value="${todayIso()}" /></label><label class="f">Downtime (h)<input type="number" name="downtime" min="0" step="0.5" value="0" /></label><label class="f">Repair cost<input type="number" name="cost" min="0" value="0" /></label></div><label class="f">What failed *<textarea name="text"></textarea></label><label class="chk"><input type="checkbox" name="serviced" /> Serviced after the repair (resets the service date)</label>`,
    onSave: (form) => { const f = formVals(form); if (!f.text) return 'Describe the failure.'; upsertEquipment({ ...e, failures: [...e.failures, { date: f.date, text: f.text, downtime: +f.downtime || 0, cost: +f.cost || 0 }], lastService: f.serviced ? f.date : e.lastService }); toast('Failure logged'); },
  });
}
export function init() {
  render(); addEventListener('st:data', render);
  $('#app').addEventListener('click', (ev) => {
    const el = ev.target as HTMLElement, s = load();
    if (el.closest('[data-add]')) edit();
    const ed = el.closest<HTMLElement>('[data-edit]'); if (ed) edit(s.equipment.find((x) => x.id === ed.dataset.edit));
    const fl = el.closest<HTMLElement>('[data-fail]'); if (fl) { const e = s.equipment.find((x) => x.id === fl.dataset.fail); if (e) logFail(e); }
  });
}
