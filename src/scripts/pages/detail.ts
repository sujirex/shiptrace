/** One NCR: lifecycle, record, root cause (5 whys + fishbone), actions, photos, history, printable form. */
import type { NCR, Stage, Cause6M, Disposition } from '../../lib/types';
import { load, ncrOf, upsertNcr, vesselOf, putPhoto, getPhoto, delPhoto, shrink, deleteNcr } from '../store';
import { STAGES, STAGE_HINT, SIX_M, SIX_M_HINT, DISPOSITIONS, TIER_NAME, blockOf } from '../../lib/catalog';
import { costOf, isOverdue, daysBetween, todayIso, patterns } from '../../lib/qa';
import { fishbone, lifecycle } from '../../lib/diagrams';
import { hullProfile } from '../../lib/hull';
import { esc } from '../../lib/fmt';
import { sevChip, stgChip, money, vName, qs, ncrLink } from '../common';
import { $, openDrawer, formVals, opt, toast } from '../ui';

let tab = 'overview';
const P = (t: string) => t ? `<p>${esc(t).replace(/\n/g, '<br>')}</p>` : '<p class="empty">Not recorded yet.</p>';

function measuredBox(n: NCR) {
  const m = n.measured; if (!m) return '';
  // limit is an upper limit for most measures; for minimums (DFT, insulation resistance) "lower is worse"
  const isMin = !!m.min;
  const ok = isMin ? m.value >= m.limit : m.value <= m.limit;
  return `<div class="meas ${ok ? 'ok' : ''}"><span>${esc(m.param)}</span><b>${m.value} ${esc(m.unit)}</b><span>${isMin ? 'minimum' : 'limit'} ${m.limit} ${esc(m.unit)}</span><span>${ok ? 'within limit' : `${Math.abs(m.value - m.limit).toFixed(m.value < 10 ? 1 : 0)} ${esc(m.unit)} ${isMin ? 'short' : 'over'}`}</span>${m.ref ? `<small style="flex-basis:100%">${esc(m.ref)}</small>` : ''}</div>`;
}

function render(n: NCR) {
  const s = load(), v = vesselOf(n.vessel), b = blockOf(v, n.block), cur = STAGES.indexOf(n.stage), today = todayIso();
  const RX: Record<string, RegExp> = { Contained: /^contained/i, Corrected: /^correct/i, Verified: /^verified/i, Closed: /^closed/i };
  const stageDates = STAGES.map((st, i) => i === 0 ? n.raisedDate : n.history.find((h) => RX[st]?.test(h.text))?.t);
  const c = n.cost, pat = patterns(s.ncrs).find((p) => p.ids.includes(n.id));
  const next = STAGES[cur + 1] as Stage | undefined;
  $('#app').classList.add('ncr-detail');
  $('#app').innerHTML = `
  <div class="ph"><div><p class="code">${esc(vName(n.vessel))} · ${esc(v?.hull ?? '')}</p><h1>${esc(n.id)} <small class="muted" style="font-size:16px;font-weight:500">${esc(n.subtype ?? n.category)}</small></h1>
    <p>${sevChip(n.severity)} &nbsp; ${stgChip(n)} &nbsp; <span class="muted">${esc(n.category)} · ${esc(n.source)} · raised ${esc(n.raisedDate)} by ${esc(n.raisedBy)}</span>${n.classHold ? ' &nbsp; <span class="chip bad">Class hold</span>' : ''}</p></div>
    <div class="acts no-print">${n.stage !== 'Closed' && n.stage !== 'Cancelled' && next ? `<button type="button" class="btn primary" data-advance>Move to ${esc(next)}</button>` : ''}<a class="btn" href="/ncr/new/?id=${encodeURIComponent(n.id)}">Edit</a><button type="button" class="btn" data-print>Print NCR form</button></div></div>
  <section class="card no-print">${lifecycle(STAGES, n.stage === 'Closed' ? 5 : cur, stageDates, STAGES.map((x) => STAGE_HINT[x]))}
    ${isOverdue(n, today) ? `<p class="fine od">Target date ${esc(n.targetDate)} passed ${daysBetween(n.targetDate, today)} days ago.</p>` : n.stage !== 'Closed' ? `<p class="fine">Target ${esc(n.targetDate)} · ${daysBetween(today, n.targetDate)} days left.</p>` : `<p class="fine">Closed ${esc(n.closedDate ?? '')}, ${daysBetween(n.raisedDate, n.closedDate ?? n.raisedDate)} days after raising${n.closedDate && n.closedDate > n.targetDate ? ` — ${daysBetween(n.targetDate, n.closedDate)} days after target` : ', on time'}.</p>`}</section>
  ${pat && pat.n > 2 ? `<div class="banner warn no-print" style="margin-top:14px">This defect has occurred ${pat.n} times on ${pat.vessels.length} vessel${pat.vessels.length > 1 ? 's' : ''}. <a href="/lessons/#${encodeURIComponent(pat.key)}">See the pattern and lessons</a></div>` : ''}
  <div class="tabs no-print" role="tablist" style="margin-top:14px">${[['overview', 'Record'], ['cause', 'Root cause'], ['actions', 'Actions & verification'], ['photos', `Photos${n.photos?.length ? ` (${n.photos.length})` : ''}`], ['history', 'History']].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
  <div data-pane="overview" ${tab !== 'overview' ? 'hidden' : ''}><div class="grid g21">
    <section class="card"><h2>Nonconformity</h2>${P(n.description)}${measuredBox(n)}
      <dl class="dl" style="margin-top:12px">
        <dt>Vessel</dt><dd>${esc(vName(n.vessel))} (${esc(v?.hull ?? '')}, ${esc(v?.type ?? '')})</dd>
        <dt>Block</dt><dd>${b ? `${esc(b.code)} · ${esc(b.name ?? TIER_NAME[b.tier])}` : esc(n.block ?? '—')}</dd>
        <dt>Frames</dt><dd>${n.fr0 != null ? `Fr ${n.fr0}${n.fr1 != null && n.fr1 !== n.fr0 ? `–${n.fr1}` : ''}` : '—'}</dd>
        <dt>Location</dt><dd>${esc(n.location)}</dd>
        <dt>Drawing</dt><dd class="mono">${esc(n.drawing ?? '—')}</dd>
        <dt>Department</dt><dd>${esc(n.department)}</dd>
        <dt>Assigned to</dt><dd>${esc(n.assignedTo ?? '—')}</dd>
        <dt>Class</dt><dd>${esc(n.classSociety ?? '—')}${n.classRef ? ` · <span class="mono">${esc(n.classRef)}</span>` : ''}${n.classHold ? ' · hold point' : ''}</dd>
        <dt>Target date</dt><dd>${esc(n.targetDate)}</dd>
      </dl></section>
    <div><section class="card"><h2>Position on the hull</h2>${v ? hullProfile(v, { label: `Location of ${n.id}`, compact: true, W: 520, selected: n.block, mark: n.fr0 != null ? { fr0: n.fr0, fr1: n.fr1 ?? n.fr0, block: n.block } : undefined }) : ''}</section>
      <section class="card"><h2>Cost of rework</h2>${c ? `<dl class="dl"><dt>Labour</dt><dd class="mono">${c.hours} h × ${money(c.rate)} = ${money(c.hours * c.rate)}</dd><dt>Material</dt><dd class="mono">${money(c.material)}</dd><dt>Other</dt><dd class="mono">${money(c.other)}</dd><dt><b>Total</b></dt><dd class="mono"><b>${money(costOf(n))}</b></dd></dl>` : '<p class="empty">No cost recorded.</p>'}</section></div>
  </div></div>
  <div data-pane="cause" ${tab !== 'cause' ? 'hidden' : ''}>
    <section class="card"><div class="ch"><h2>5 whys</h2><div class="r"><button type="button" class="btn sm" data-edit-cause>Edit root cause</button></div></div>
      ${n.whys?.length ? `<ol class="whys">${n.whys.map((w) => `<li>${esc(w)}</li>`).join('')}</ol><p class="fine">The last answer is the root cause to act on. Primary category: <b>${esc(n.rootCat ?? '—')}</b>.</p>` : '<p class="empty">Not analysed yet. Ask "why?" until you reach a cause the yard can act on — usually a method or system gap, not a person.</p>'}</section>
    <section class="card"><h2>Cause and effect (Ishikawa)</h2>${fishbone(`${n.subtype ?? n.category}`, n.causes ?? [], n.rootCat)}<p class="fine">Six Ms: man, machine, method, material, measurement, environment. The highlighted bone is the primary cause.</p></section>
  </div>
  <div data-pane="actions" ${tab !== 'actions' ? 'hidden' : ''}><div class="grid g2">
    <section class="card"><h2>1 · Containment</h2>${P(n.containment ?? '')}<h2 style="margin-top:14px">2 · Disposition</h2><p><span class="chip ${n.disposition === 'Pending' ? 'warn' : 'info'}">${esc(n.disposition)}</span>${n.disposition.startsWith('Use as is') ? ' <span class="hint">needs owner / class acceptance as a concession</span>' : ''}</p>
      <h2 style="margin-top:14px">3 · Correction</h2>${P(n.correction ?? '')}</section>
    <section class="card"><h2>4 · Corrective action <small>removes the cause</small></h2>${P(n.corrective ?? '')}
      <h2 style="margin-top:14px">5 · Verification</h2>${P(n.verification ?? '')}${n.verifiedBy ? `<p class="fine">By ${esc(n.verifiedBy)} on ${esc(n.verifiedDate ?? '')}</p>` : ''}
      <h2 style="margin-top:14px">Lesson learned</h2>${n.lesson ? `<div class="lesson">${esc(n.lesson)}</div>` : '<p class="empty">Add one when closing, so the next block or vessel avoids it.</p>'}</section>
  </div></div>
  <div data-pane="photos" ${tab !== 'photos' ? 'hidden' : ''}><section class="card"><h2>Photos</h2>
    <label class="drop no-print" data-drop><input type="file" accept="image/*" multiple hidden data-file /><b>Add photos</b><span>Drop images here or tap to choose. They are resized and kept in this browser only.</span></label>
    <div class="photos" data-photos style="margin-top:12px"></div></section></div>
  <div data-pane="history" ${tab !== 'history' ? 'hidden' : ''}><section class="card"><h2>History</h2><ul class="list">${[...n.history].reverse().map((h) => `<li><span class="when">${esc(h.t)}</span><span>${esc(h.text)}${h.by ? ` <span class="muted">· ${esc(h.by)}</span>` : ''}</span></li>`).join('')}</ul>
    <p class="fine"><button type="button" class="btn sm danger" data-delete>Delete this NCR</button></p></section></div>
  ${printForm(n)}`;
  if (tab === 'photos') loadPhotos(n);
}

function printForm(n: NCR) {
  const s = load(), v = vesselOf(n.vessel);
  const row = (k: string, val?: string) => `<dt>${k}</dt><dd>${esc(val ?? '—').replace(/\n/g, '<br>')}</dd>`;
  return `<div class="print-only pf"><h1>${esc(s.settings.yard)} — Non-conformance report ${esc(n.id)}</h1>
    <dl class="dl">${row('Vessel', `${v?.name ?? ''} (${v?.hull ?? ''})`)}${row('Block / frames', `${n.block ?? ''} ${n.fr0 != null ? `Fr ${n.fr0}–${n.fr1 ?? n.fr0}` : ''}`)}${row('Location', n.location)}${row('Drawing', n.drawing)}
    ${row('Category', `${n.category} — ${n.subtype ?? ''}`)}${row('Severity', n.severity)}${row('Source', n.source)}${row('Raised', `${n.raisedDate} by ${n.raisedBy}`)}${row('Target date', n.targetDate)}${row('Class', `${n.classSociety ?? ''} ${n.classRef ?? ''}`)}
    ${row('Description', n.description)}${n.measured ? row('Measured', `${n.measured.param}: ${n.measured.value} ${n.measured.unit} (limit ${n.measured.limit} ${n.measured.unit}; ${n.measured.ref ?? ''})`) : ''}
    ${row('Containment', n.containment)}${row('Disposition', n.disposition)}${row('Correction', n.correction)}${row('Root cause', `${n.rootCat ?? ''}: ${n.whys?.[n.whys.length - 1] ?? ''}`)}${row('Corrective action', n.corrective)}${row('Verification', n.verification)}${row('Lesson learned', n.lesson)}</dl>
    <div class="sig"><div>Raised by (QA)</div><div>Responsible department</div><div>QA manager / class surveyor</div></div></div>`;
}

async function loadPhotos(n: NCR) {
  const host = document.querySelector<HTMLElement>('[data-photos]'); if (!host) return;
  host.innerHTML = '';
  for (const k of n.photos ?? []) {
    const blob = await getPhoto(k).catch(() => undefined); if (!blob) continue;
    const url = URL.createObjectURL(blob), f = document.createElement('figure');
    f.innerHTML = `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Photo for ${esc(n.id)}" loading="lazy" /></a><button type="button" class="icon-btn no-print" data-delphoto="${esc(k)}" aria-label="Remove photo">×</button>`;
    host.appendChild(f);
  }
  if (!n.photos?.length) host.innerHTML = '<p class="empty">No photos yet.</p>';
}

function advance(n: NCR) {
  const cur = STAGES.indexOf(n.stage), next = STAGES[cur + 1]; if (!next) return;
  const ta = (name: string, label: string, val = '', req = true, hint = '') => `<label class="f">${label}${req ? ' *' : ''}${hint ? ` <span class="hint">${hint}</span>` : ''}<textarea name="${name}" rows="3">${esc(val)}</textarea></label>`;
  let body = '';
  if (next === 'Contained') body = `${ta('containment', 'Containment', n.containment, true, 'tag, hold, check similar items')}<label class="f">Disposition *<select name="disposition">${DISPOSITIONS.map((d) => opt(d, d, n.disposition)).join('')}</select></label>`;
  if (next === 'Corrected') body = `${ta('correction', 'Correction done', n.correction)}<label class="f">Primary root cause (6M) *<select name="rootCat">${opt('', 'Choose…', n.rootCat)}${SIX_M.map((m) => opt(m, `${m} — ${SIX_M_HINT[m]}`, n.rootCat)).join('')}</select></label>${ta('whys', '5 whys', (n.whys ?? []).join('\n'), false, 'one answer per line')}${ta('corrective', 'Corrective action', n.corrective, true, 'what changes so it does not recur')}`;
  if (next === 'Verified') body = `${ta('verification', 'Verification and result', n.verification, true, 'NDT, test, re-inspection')}<div class="fgrid"><label class="f">Verified by *<input type="text" name="verifiedBy" value="${esc(n.verifiedBy ?? '')}" /></label><label class="f">Date<input type="date" name="verifiedDate" value="${esc(n.verifiedDate ?? todayIso())}" /></label></div>`;
  if (next === 'Closed') body = `${ta('lesson', 'Lesson learned', n.lesson, false, 'one sentence the next team should know')}<label class="f">Close date<input type="date" name="closedDate" value="${todayIso()}" /></label>${n.classHold ? '<label class="chk"><input type="checkbox" name="classOk" /> Class / owner accepted the close-out</label>' : ''}`;
  openDrawer({
    title: `${n.id}: move to ${next}`, saveLabel: `Move to ${next}`, body: `<p class="muted" style="margin:0">${esc(STAGE_HINT[next])}</p>${body}`,
    onSave: (form) => {
      const f = formVals(form);
      const need = (k: string, l: string) => (!f[k] ? `${l} is required.` : '');
      const err = next === 'Contained' ? need('containment', 'Containment') || (f.disposition === 'Pending' ? 'Choose a disposition.' : '')
        : next === 'Corrected' ? need('correction', 'Correction') || need('rootCat', 'Root cause') || need('corrective', 'Corrective action')
        : next === 'Verified' ? need('verification', 'Verification') || need('verifiedBy', 'Verified by')
        : n.classHold && !(form.querySelector('[name=classOk]') as HTMLInputElement)?.checked ? 'Confirm class / owner acceptance first.' : '';
      if (err) return err;
      const u: NCR = { ...n, stage: next };
      if (next === 'Contained') { u.containment = f.containment; u.disposition = f.disposition as Disposition; }
      if (next === 'Corrected') { u.correction = f.correction; u.rootCat = f.rootCat as Cause6M; u.whys = f.whys ? f.whys.split('\n').map((x) => x.trim()).filter(Boolean) : u.whys; u.corrective = f.corrective; }
      if (next === 'Verified') { u.verification = f.verification; u.verifiedBy = f.verifiedBy; u.verifiedDate = f.verifiedDate || todayIso(); }
      if (next === 'Closed') { u.lesson = f.lesson || u.lesson; u.closedDate = f.closedDate || todayIso(); u.classHold = false; }
      upsertNcr(u, next === 'Contained' ? `Contained; disposition: ${u.disposition}` : next); toast(`${n.id} moved to ${next}`); return;
    },
  });
}

function editCause(n: NCR) {
  const rows = SIX_M.map((m) => `<label class="f">${m} <span class="hint">${esc(SIX_M_HINT[m])}</span><textarea name="c_${m}" rows="2" placeholder="One cause per line">${esc((n.causes ?? []).filter((c) => c.cat === m).map((c) => c.text).join('\n'))}</textarea></label>`).join('');
  openDrawer({
    title: `Root cause: ${n.id}`, body: `<label class="f">Primary cause<select name="rootCat">${opt('', '—', n.rootCat)}${SIX_M.map((m) => opt(m, m, n.rootCat)).join('')}</select></label><label class="f">5 whys <span class="hint">one per line, last line is the root cause</span><textarea name="whys" rows="5">${esc((n.whys ?? []).join('\n'))}</textarea></label>${rows}`,
    onSave: (form) => {
      const f = formVals(form);
      upsertNcr({ ...n, rootCat: (f.rootCat || undefined) as Cause6M | undefined, whys: f.whys.split('\n').map((x) => x.trim()).filter(Boolean), causes: SIX_M.flatMap((m) => (f[`c_${m}`] ?? '').split('\n').map((x) => x.trim()).filter(Boolean).map((text) => ({ cat: m, text }))) }, 'Root cause analysis updated');
    },
  });
}

export function init() {
  const id = qs('id'), app = $('#app');
  const get = () => ncrOf(id);
  const show = () => { const n = get(); if (!n) { app.innerHTML = `<div class="card"><h1>NCR not found</h1><p class="muted">${esc(id)} is not in this browser's register.</p><p><a class="btn" href="/ncr/">Back to register</a></p></div>`; return; } document.title = `${n.id} — ShipTrace`; render(n); };
  show(); addEventListener('st:data', show);
  if (location.hash.slice(1)) tab = location.hash.slice(1);
  app.addEventListener('click', async (e) => {
    const el = e.target as HTMLElement, n = get(); if (!n) return;
    const tb = el.closest<HTMLElement>('[data-tab]'); if (tb) { tab = tb.dataset.tab!; history.replaceState(null, '', `#${tab}`); render(n); return; }
    if (el.closest('[data-advance]')) advance(n);
    if (el.closest('[data-edit-cause]')) editCause(n);
    if (el.closest('[data-print]')) print();
    if (el.closest('[data-delete]') && confirm(`Delete ${n.id}? This cannot be undone.`)) { for (const k of n.photos ?? []) await delPhoto(k); deleteNcr(n.id); location.href = '/ncr/'; }
    const dp = el.closest<HTMLElement>('[data-delphoto]'); if (dp) { await delPhoto(dp.dataset.delphoto!); upsertNcr({ ...n, photos: (n.photos ?? []).filter((k) => k !== dp.dataset.delphoto) }, 'Photo removed'); }
  });
  const addFiles = async (files: FileList | null) => {
    const n = get(); if (!n || !files?.length) return;
    const keys: string[] = [];
    for (const f of [...files].filter((x) => x.type.startsWith('image/')).slice(0, 12)) { const k = `${n.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; await putPhoto(k, await shrink(f)); keys.push(k); }
    if (keys.length) { upsertNcr({ ...n, photos: [...(n.photos ?? []), ...keys] }, `${keys.length} photo${keys.length > 1 ? 's' : ''} added`); toast('Photos added'); }
  };
  app.addEventListener('change', (e) => { const el = e.target as HTMLInputElement; if (el.matches('[data-file]')) addFiles(el.files); });
  app.addEventListener('dragover', (e) => { const d = (e.target as HTMLElement).closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('on'); } });
  app.addEventListener('dragleave', (e) => (e.target as HTMLElement).closest('[data-drop]')?.classList.remove('on'));
  app.addEventListener('drop', (e) => { const d = (e.target as HTMLElement).closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('on'); addFiles(e.dataTransfer?.files ?? null); } });
  void ncrLink;
}
