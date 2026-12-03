/** Raise or edit an NCR. Block is picked from a list or by clicking the hull profile; target date follows severity. */
import type { NCR, Severity, Category, Source, Disposition, Stage } from '../../lib/types';
import { load, ncrOf, upsertNcr, newId, vesselOf } from '../store';
import { CATEGORIES, SUBTYPES, SEVERITIES, SEVERITY_HINT, SOURCES, DEPARTMENTS, DISPOSITIONS, blockLabel } from '../../lib/catalog';
import { hullProfile } from '../../lib/hull';
import { todayIso } from '../../lib/qa';
import { esc } from '../../lib/fmt';
import { qs, ncrLink } from '../common';
import { $, opt, formVals, toast } from '../ui';

const DUE: Record<Severity, number> = { Critical: 5, Major: 14, Minor: 21 };
const DEPT: Record<Category, string> = { Weld: 'Welding', 'Alignment & fairness': 'Hull erection', Material: 'Stores & purchase', Piping: 'Pipe shop', Coating: 'Painting', Outfitting: 'Outfitting', Electrical: 'Electrical', Machinery: 'Machinery', Dimensional: 'Hull fabrication', Documentation: 'Design office' };
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

export function init() {
  const s = load(), editId = qs('id'), ed = editId ? ncrOf(editId) : undefined;
  const lastV = (() => { try { return localStorage.getItem('shiptrace-last-vessel') ?? ''; } catch { return ''; } })();
  const n: Partial<NCR> = ed ? { ...ed } : { vessel: qs('v') || lastV || s.vessels[0]?.id, block: qs('block') || undefined, category: 'Weld', severity: 'Major', source: 'Internal QA', raisedDate: todayIso(), department: 'Welding', disposition: 'Pending', cost: { hours: 0, rate: s.settings.rate, material: 0, other: 0 } };
  if (!ed) {
    const c = qs('cat') as Category; if (CATEGORIES.includes(c)) { n.category = c; n.department = DEPT[c]; }
    if (qs('sub')) n.subtype = qs('sub');
    if (qs('m_param')) n.measured = { param: qs('m_param'), value: +qs('m_value'), limit: +qs('m_limit'), unit: qs('m_unit'), ref: qs('m_ref') || undefined, min: qs('m_min') === '1' || undefined };
    n.targetDate = addDays(n.raisedDate!, DUE[n.severity!]);
  }
  const app = $('#app');
  const ta = (k: keyof NCR, l: string, rows = 3, hint = '') => `<label class="f wide">${l}${hint ? ` <span class="hint">${hint}</span>` : ''}<textarea name="${k}" rows="${rows}">${esc((n[k] as string) ?? '')}</textarea></label>`;
  const inp = (k: string, l: string, val: unknown, type = 'text', extra = '') => `<label class="f">${l}<input type="${type}" name="${k}" value="${esc(val ?? '')}" ${extra} /></label>`;
  app.innerHTML = `<form class="card" novalidate data-form>
    <div class="formsec"><h2 class="fh">1 · Where <small>vessel, block and frames — click a block on the profile to pick it</small></h2>
      <div class="fgrid"><label class="f">Vessel *<select name="vessel" data-vessel>${s.vessels.map((v) => opt(v.id, `${v.hull} ${v.name}`, n.vessel)).join('')}</select></label>
        <label class="f">Block<select name="block" data-block></select></label>${inp('fr0', 'Frame from', n.fr0, 'number', 'min="0" step="1"')}${inp('fr1', 'Frame to', n.fr1, 'number', 'min="0" step="1"')}
        <label class="f wide">Location * <span class="hint">compartment, deck, side, member</span><input type="text" name="location" value="${esc(n.location ?? '')}" placeholder="e.g. No. 3 WBT, P, bottom longitudinal 7 to floor" /></label>
        ${inp('drawing', 'Drawing / document', n.drawing)}</div>
      <div data-hull style="margin-top:8px"></div></div>
    <div class="formsec"><h2 class="fh">2 · What</h2>
      <div class="fgrid"><label class="f">Category *<select name="category" data-cat>${CATEGORIES.map((c) => opt(c, c, n.category)).join('')}</select></label>
        <label class="f">Sub-type<select name="subtype" data-sub></select></label>
        <label class="f">Source<select name="source">${SOURCES.map((c) => opt(c, c, n.source)).join('')}</select></label></div>
      <fieldset class="sevpick"><legend class="f">Severity *</legend>${SEVERITIES.map((v) => `<label class="sevopt"><input type="radio" name="severity" value="${v}" ${n.severity === v ? 'checked' : ''} /><span><span class="sev ${v}">${v}</span><small>${esc(SEVERITY_HINT[v])}</small></span></label>`).join('')}</fieldset>
      ${ta('description', 'Description *', 3, 'what was found, against which requirement')}
      <div class="fgrid"><label class="f">Measured parameter<input type="text" name="m_param" value="${esc(n.measured?.param ?? '')}" placeholder="e.g. Undercut depth" /></label>${inp('m_value', 'Measured value', n.measured?.value, 'number', 'step="any"')}${inp('m_limit', 'Limit', n.measured?.limit, 'number', 'step="any"')}${inp('m_unit', 'Unit', n.measured?.unit ?? 'mm')}<label class="f">The limit is a<select name="m_min">${opt('', 'maximum', n.measured?.min ? '1' : '')}${opt('1', 'minimum', n.measured?.min ? '1' : '')}</select></label>
        <label class="f wide">Requirement / reference<input type="text" name="m_ref" value="${esc(n.measured?.ref ?? '')}" placeholder="e.g. IACS Rec. 47 Table 8.5" /></label></div>
      <p class="fine">Not sure of the limit? <a href="/tools/" target="_blank" rel="noopener">Acceptance checks</a> for ISO 5817, IACS Rec. 47 and coating DFT.</p></div>
    <div class="formsec"><h2 class="fh">3 · Who and when</h2>
      <div class="fgrid">${inp('raisedBy', 'Raised by *', n.raisedBy)}${inp('raisedDate', 'Raised on *', n.raisedDate, 'date')}${inp('targetDate', 'Target date *', n.targetDate, 'date')}
        <label class="f">Responsible department *<select name="department">${DEPARTMENTS.map((d) => opt(d, d, n.department)).join('')}</select></label>${inp('assignedTo', 'Assigned to', n.assignedTo)}
        ${inp('classSociety', 'Class society', n.classSociety ?? vesselOf(n.vessel ?? '')?.classSociety)}${inp('classRef', 'Class reference', n.classRef)}
        <label class="chk" style="align-self:end"><input type="checkbox" name="classHold" ${n.classHold ? 'checked' : ''} /> Class / owner hold point</label></div></div>
    <div class="formsec"><h2 class="fh">4 · Cost of rework <small>optional</small></h2>
      <div class="fgrid">${inp('c_hours', 'Labour hours', n.cost?.hours ?? 0, 'number', 'min="0" step="0.5"')}${inp('c_rate', 'Rate per hour', n.cost?.rate ?? s.settings.rate, 'number', 'min="0"')}${inp('c_material', 'Material', n.cost?.material ?? 0, 'number', 'min="0"')}${inp('c_other', 'Other (NDT, crane, class)', n.cost?.other ?? 0, 'number', 'min="0"')}</div></div>
    ${ed ? `<div class="formsec"><h2 class="fh">5 · Actions <small>usually filled as the NCR moves through its stages</small></h2>
      <div class="fgrid">${ta('containment', 'Containment', 2)}<label class="f">Disposition<select name="disposition">${DISPOSITIONS.map((d) => opt(d, d, n.disposition)).join('')}</select></label>${ta('correction', 'Correction', 2)}${ta('corrective', 'Corrective action', 2)}${ta('verification', 'Verification', 2)}${ta('lesson', 'Lesson learned', 2)}
      <label class="chk"><input type="checkbox" name="cancel" ${n.stage === 'Cancelled' ? 'checked' : ''} /> Cancelled — raised in error or duplicate</label></div></div>` : ''}
    <p class="err" data-err hidden></p>
    <div class="ch" style="margin-top:16px"><div class="r"><a class="btn" href="${ed ? ncrLink(ed) : '/ncr/'}">Cancel</a><button type="submit" class="btn primary">${ed ? 'Save changes' : 'Raise NCR'}</button></div></div>
  </form>`;
  const form = app.querySelector<HTMLFormElement>('[data-form]')!;
  const fillBlocks = () => {
    const v = vesselOf((form.elements.namedItem('vessel') as HTMLSelectElement).value), sel = form.querySelector<HTMLSelectElement>('[data-block]')!;
    sel.innerHTML = opt('', '— none —', n.block) + (v?.blocks ?? []).slice().sort((a, b) => a.fr0 - b.fr0 || a.tier - b.tier).map((b) => opt(b.code, blockLabel(b), n.block)).join('');
    const hull = form.querySelector<HTMLElement>('[data-hull]')!;
    hull.innerHTML = v ? hullProfile(v, { label: `Pick a block on ${v.name}`, W: 1000, selected: n.block, mark: n.fr0 != null && !isNaN(n.fr0) ? { fr0: n.fr0, fr1: n.fr1 ?? n.fr0 } : undefined }) : '';
  };
  const fillSub = () => { const c = (form.elements.namedItem('category') as HTMLSelectElement).value as Category; form.querySelector<HTMLSelectElement>('[data-sub]')!.innerHTML = opt('', '—', n.subtype) + SUBTYPES[c].map((x) => opt(x, x, n.subtype)).join(''); };
  fillBlocks(); fillSub();
  form.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.name === 'vessel') { n.vessel = el.value; n.block = undefined; fillBlocks(); const cs = vesselOf(el.value)?.classSociety; if (cs) (form.elements.namedItem('classSociety') as HTMLInputElement).value = cs; }
    if (el.name === 'block') { n.block = el.value || undefined; const b = vesselOf(n.vessel!)?.blocks.find((x) => x.code === n.block); if (b && !(form.elements.namedItem('fr0') as HTMLInputElement).value) { (form.elements.namedItem('fr0') as HTMLInputElement).value = String(b.fr0); (form.elements.namedItem('fr1') as HTMLInputElement).value = String(b.fr1); } fillBlocks(); }
    if (el.name === 'fr0' || el.name === 'fr1') { n.fr0 = parseFloat((form.elements.namedItem('fr0') as HTMLInputElement).value); n.fr1 = parseFloat((form.elements.namedItem('fr1') as HTMLInputElement).value); fillBlocks(); }
    if (el.name === 'category') { n.subtype = undefined; fillSub(); if (!ed) (form.elements.namedItem('department') as HTMLSelectElement).value = DEPT[el.value as Category]; }
    if ((el.name === 'severity' || el.name === 'raisedDate') && !ed) { const sev = (form.querySelector('[name=severity]:checked') as HTMLInputElement)?.value as Severity, rd = (form.elements.namedItem('raisedDate') as HTMLInputElement).value; if (sev && rd) (form.elements.namedItem('targetDate') as HTMLInputElement).value = addDays(rd, DUE[sev]); }
  });
  form.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-block]:not(select)');
    if (b) { const sel = form.querySelector<HTMLSelectElement>('select[data-block]')!; sel.value = b.dataset.block!; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  form.addEventListener('keydown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('g[data-block]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = formVals(form), err = form.querySelector<HTMLElement>('[data-err]')!;
    const miss = [['vessel', 'Vessel'], ['location', 'Location'], ['description', 'Description'], ['raisedBy', 'Raised by'], ['raisedDate', 'Raised on'], ['targetDate', 'Target date']].filter(([k]) => !f[k]).map(([, l]) => l);
    if (!f.severity) miss.push('Severity');
    if (miss.length) { err.textContent = `Please fill in: ${miss.join(', ')}.`; err.hidden = false; err.scrollIntoView({ block: 'center' }); return; }
    if (f.targetDate < f.raisedDate) { err.textContent = 'Target date is before the raised date.'; err.hidden = false; return; }
    const num = (k: string) => (f[k] === '' || f[k] == null ? undefined : +f[k]);
    const mv = num('m_value'), ml = num('m_limit');
    const rec: NCR = {
      ...(ed ?? { history: [], stage: 'Raised' as Stage }), id: ed?.id ?? newId(f.raisedDate),
      vessel: f.vessel, block: f.block || undefined, fr0: num('fr0'), fr1: num('fr1') ?? num('fr0'), location: f.location, drawing: f.drawing || undefined,
      category: f.category as Category, subtype: f.subtype || undefined, severity: f.severity as Severity, source: f.source as Source, description: f.description,
      measured: f.m_param && mv != null && ml != null ? { param: f.m_param, value: mv, limit: ml, unit: f.m_unit || '', ref: f.m_ref || undefined, min: f.m_min === '1' || undefined } : undefined,
      raisedBy: f.raisedBy, raisedDate: f.raisedDate, targetDate: f.targetDate, department: f.department, assignedTo: f.assignedTo || undefined,
      classSociety: f.classSociety || undefined, classRef: f.classRef || undefined, classHold: !!f.classHold,
      disposition: (f.disposition as Disposition) || ed?.disposition || 'Pending',
      cost: { hours: num('c_hours') ?? 0, rate: num('c_rate') ?? s.settings.rate, material: num('c_material') ?? 0, other: num('c_other') ?? 0 },
    };
    if (ed) { for (const k of ['containment', 'correction', 'corrective', 'verification', 'lesson'] as const) rec[k] = f[k] || undefined; if (f.cancel) rec.stage = 'Cancelled'; else if (ed.stage === 'Cancelled') rec.stage = 'Raised'; }
    try { localStorage.setItem('shiptrace-last-vessel', rec.vessel); } catch { /* ignore */ }
    upsertNcr(rec, ed ? (rec.stage === 'Cancelled' && ed.stage !== 'Cancelled' ? 'Cancelled' : 'Record edited') : undefined);
    if (!ed) rec.history = [{ t: rec.raisedDate, text: 'NCR raised', by: rec.raisedBy }];
    upsertNcr(rec);
    toast(ed ? 'Saved' : `${rec.id} raised`);
    location.href = ncrLink(rec);
  });
}
