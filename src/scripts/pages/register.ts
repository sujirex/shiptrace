/** NCR register: filter, search, sort and export. Filters live in the URL so a view can be bookmarked or shared. */
import type { NCR } from '../../lib/types';
import { load } from '../store';
import { isOpen, isOverdue, costOf, todayIso, daysBetween } from '../../lib/qa';
import { CATEGORIES, SEVERITIES, STAGES, DEPARTMENTS } from '../../lib/catalog';
import { esc } from '../../lib/fmt';
import { sevChip, stgChip, ncrLink, money, vName, demoBanner } from '../common';
import { $, download, csv, opt } from '../ui';

type F = { q: string; v: string; cat: string; sev: string; st: string; dept: string; block: string; sort: string; dir: 1 | -1 };
const P = new URLSearchParams(location.search);
const f: F = { q: P.get('q') ?? '', v: P.get('v') ?? '', cat: P.get('cat') ?? '', sev: P.get('sev') ?? '', st: P.get('open') === '1' ? 'open' : P.get('st') ?? '', dept: P.get('dept') ?? '', block: P.get('block') ?? '', sort: P.get('sort') ?? 'raised', dir: (P.get('dir') === '1' ? 1 : -1) };
if (P.get('sort') === 'target' && !P.get('dir')) f.dir = 1;

const COLS: [string, string, (n: NCR) => string | number][] = [
  ['id', 'NCR', (n) => n.id], ['vessel', 'Vessel · block', (n) => vName(n.vessel) + (n.block ?? '')], ['cat', 'Defect', (n) => n.category + (n.subtype ?? '')],
  ['sev', 'Severity', (n) => SEVERITIES.indexOf(n.severity)], ['stage', 'Stage', (n) => STAGES.indexOf(n.stage)], ['raised', 'Raised', (n) => n.raisedDate],
  ['target', 'Target', (n) => n.targetDate], ['dept', 'Department', (n) => n.department], ['cost', 'Cost', (n) => costOf(n)],
];
function match(n: NCR) {
  if (f.v && n.vessel !== f.v) return false;
  if (f.cat && n.category !== f.cat) return false;
  if (f.sev && n.severity !== f.sev) return false;
  if (f.dept && n.department !== f.dept) return false;
  if (f.block && n.block !== f.block) return false;
  if (f.st === 'open' && !isOpen(n)) return false;
  if (f.st === 'overdue' && !isOverdue(n)) return false;
  if (f.st === 'closed' && n.stage !== 'Closed') return false;
  if (f.st && !['open', 'overdue', 'closed'].includes(f.st) && n.stage !== f.st) return false;
  if (f.q) {
    const hay = `${n.id} ${vName(n.vessel)} ${n.block ?? ''} ${n.location} ${n.category} ${n.subtype ?? ''} ${n.description} ${n.department} ${n.raisedBy} ${n.assignedTo ?? ''} ${n.classRef ?? ''} ${n.drawing ?? ''}`.toLowerCase();
    if (!f.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
function sync() {
  const u = new URLSearchParams();
  for (const [k, val] of Object.entries({ q: f.q, v: f.v, cat: f.cat, sev: f.sev, st: f.st, dept: f.dept, block: f.block })) if (val) u.set(k, val);
  if (f.sort !== 'raised') u.set('sort', f.sort); if (f.dir === 1 && f.sort !== 'target') u.set('dir', '1');
  history.replaceState(null, '', `${location.pathname}${u.toString() ? '?' + u : ''}`);
}
function rows() {
  const s = load(), list = s.ncrs.filter(match), col = COLS.find((c) => c[0] === f.sort) ?? COLS[5];
  return list.sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * f.dir; });
}
function render() {
  const s = load(), list = rows(), today = todayIso();
  const sel = (name: string, cur: string, opts: [string, string][], label: string) => `<select data-f="${name}" aria-label="${label}">${opts.map(([v, l]) => opt(v, l, cur)).join('')}</select>`;
  const chips: [string, string][] = [];
  if (f.block) chips.push(['block', `Block ${f.block}`]);
  if (f.q) chips.push(['q', `“${f.q}”`]);
  $('#app').innerHTML = `${demoBanner()}<div class="filters" data-no-print>
    <input type="search" data-f="q" value="${esc(f.q)}" placeholder="Search text, ID, drawing, person…" aria-label="Search" style="min-width:220px" />
    ${sel('v', f.v, [['', 'All vessels'], ...s.vessels.map((v) => [v.id, `${v.hull} ${v.name}`] as [string, string])], 'Vessel')}
    ${sel('st', f.st, [['', 'All stages'], ['open', 'Open'], ['overdue', 'Overdue'], ['closed', 'Closed'], ...STAGES.filter((x) => x !== 'Closed').map((x) => [x, `Stage: ${x}`] as [string, string])], 'Stage')}
    ${sel('sev', f.sev, [['', 'Any severity'], ...SEVERITIES.map((x) => [x, x] as [string, string])], 'Severity')}
    ${sel('cat', f.cat, [['', 'All categories'], ...CATEGORIES.map((x) => [x, x] as [string, string])], 'Category')}
    ${sel('dept', f.dept, [['', 'All departments'], ...DEPARTMENTS.map((x) => [x, x] as [string, string])], 'Department')}
    <span class="count">${list.length} of ${s.ncrs.length}</span>
    <button type="button" class="btn sm" data-csv>Export CSV</button></div>
  ${chips.length ? `<div class="fchips">${chips.map(([k, l]) => `<span class="fchip">${esc(l)}<button type="button" data-clear="${k}" aria-label="Remove filter ${esc(l)}">×</button></span>`).join('')}</div>` : ''}
  <div class="tw"><table class="t reg"><thead><tr>${COLS.map(([k, l]) => `<th scope="col" class="${k === 'cost' ? 'n' : ''} c-${k}" aria-sort="${f.sort === k ? (f.dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sort="${k}">${l}${f.sort === k ? (f.dir === 1 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead>
  <tbody>${list.map((n) => `<tr class="${isOverdue(n, today) ? 'overdue' : ''}" data-href="${ncrLink(n)}"><td><a class="nid" href="${ncrLink(n)}">${esc(n.id)}</a></td>
    <td class="c-vessel">${esc(vName(n.vessel))}<span class="sub">${esc(n.block ?? '')}${n.fr0 != null ? ` · Fr ${n.fr0}${n.fr1 && n.fr1 !== n.fr0 ? `–${n.fr1}` : ''}` : ''}</span></td>
    <td class="c-cat"><span class="nm">${esc(n.subtype ?? n.category)}</span><span class="desc">${esc(n.category)} · ${esc(n.location)}</span></td>
    <td>${sevChip(n.severity)}</td><td>${stgChip(n)}</td>
    <td class="d mono c-raised">${esc(n.raisedDate)}</td><td class="d mono c-target">${esc(n.targetDate)}${isOpen(n) && !isOverdue(n, today) ? `<span class="sub">${daysBetween(today, n.targetDate)} d left</span>` : ''}</td>
    <td class="c-dept">${esc(n.department)}</td><td class="n c-cost">${costOf(n) ? money(costOf(n)) : '—'}</td></tr>`).join('') || `<tr><td colspan="9" class="empty">No NCRs match these filters.</td></tr>`}</tbody></table></div>`;
}
export function init() {
  sync(); render(); addEventListener('st:data', render);
  const app = $('#app');
  let t = 0;
  app.addEventListener('input', (e) => { const el = e.target as HTMLInputElement; if (el.dataset.f === 'q') { clearTimeout(t); t = window.setTimeout(() => { f.q = el.value.trim(); sync(); const pos = el.selectionStart; render(); const n = app.querySelector<HTMLInputElement>('[data-f="q"]')!; n.focus(); n.setSelectionRange(pos, pos); }, 200); } });
  app.addEventListener('change', (e) => { const el = e.target as HTMLSelectElement; const k = el.dataset.f as keyof F | undefined; if (k && k !== 'q') { (f as Record<string, unknown>)[k] = el.value; sync(); render(); } });
  app.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const sb = el.closest<HTMLElement>('[data-sort]'); if (sb) { const k = sb.dataset.sort!; f.dir = f.sort === k ? (f.dir === 1 ? -1 : 1) : k === 'target' || k === 'id' ? 1 : -1; f.sort = k; sync(); render(); return; }
    const cl = el.closest<HTMLElement>('[data-clear]'); if (cl) { (f as Record<string, unknown>)[cl.dataset.clear!] = ''; sync(); render(); return; }
    if (el.closest('[data-csv]')) {
      const list = rows();
      download(`shiptrace-ncrs-${todayIso()}.csv`, csv([['NCR', 'Vessel', 'Hull', 'Block', 'Frames', 'Location', 'Category', 'Sub-type', 'Severity', 'Stage', 'Source', 'Raised', 'Target', 'Closed', 'Department', 'Raised by', 'Assigned to', 'Disposition', 'Root cause (6M)', 'Description', 'Correction', 'Corrective action', 'Class ref', 'Cost'],
        ...list.map((n) => [n.id, vName(n.vessel), load().vessels.find((v) => v.id === n.vessel)?.hull, n.block, n.fr0 != null ? `${n.fr0}-${n.fr1 ?? n.fr0}` : '', n.location, n.category, n.subtype, n.severity, n.stage, n.source, n.raisedDate, n.targetDate, n.closedDate, n.department, n.raisedBy, n.assignedTo, n.disposition, n.rootCat, n.description, n.correction, n.corrective, n.classRef, costOf(n)])]), 'text/csv');
      return;
    }
    const tr = el.closest<HTMLElement>('tr[data-href]'); if (tr && !el.closest('a')) location.href = tr.dataset.href!;
  });
  addEventListener('st:q', (e) => { f.q = String((e as CustomEvent).detail ?? ''); sync(); render(); });
}
