/** Yard settings, vessels (hull particulars and block division) and data: export, import, demo, clear. */
import type { Currency, Vessel } from '../../lib/types';
import { load, save, upsertVessel, deleteVessel, resetDemo, clearAll, importJson } from '../store';
import { makeBlocks } from '../../lib/catalog';
import { hullProfile } from '../../lib/hull';
import { todayIso } from '../../lib/qa';
import { esc } from '../../lib/fmt';
import { $, openDrawer, formVals, opt, toast, download } from '../ui';

const CURR: Currency[] = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];
function render() {
  const s = load();
  $('#app').innerHTML = `${s.seeded ? '<div class="banner">You are looking at demonstration data. Clear it below to start your own register.</div>' : ''}
  <section class="card"><h2>Yard</h2><form class="fgrid" data-yard>
    <label class="f">Yard name<input type="text" name="yard" value="${esc(s.settings.yard)}" /></label>
    <label class="f">Currency<select name="currency">${CURR.map((c) => opt(c, c, s.settings.currency)).join('')}</select></label>
    <label class="f">NCR number prefix<input type="text" name="prefix" value="${esc(s.settings.prefix)}" maxlength="8" /></label>
    <label class="f">Default labour rate per hour<input type="number" name="rate" value="${s.settings.rate}" min="0" /></label>
    <div style="align-self:end"><button type="submit" class="btn primary">Save</button></div></form>
    <p class="fine">NCR numbers follow ${esc(s.settings.prefix || 'NCR')}-YYYY-NNNN and restart each year.</p></section>
  <section class="card"><div class="ch"><h2>Vessels <small>${s.vessels.length}</small></h2><div class="r"><button type="button" class="btn sm primary" data-addv>Add vessel</button></div></div>
    ${s.vessels.map((v) => `<div class="vrow"><div><b>${esc(v.hull)} ${esc(v.name)}</b> <span class="muted">· ${esc(v.type)} · LBP ${v.lbp} m · ${v.frames} frames · ${v.blocks.length} blocks · ${s.ncrs.filter((n) => n.vessel === v.id).length} NCRs</span></div>
      ${hullProfile(v, { label: `Block division of ${v.name}`, compact: true, W: 900 })}<p><button type="button" class="btn sm" data-editv="${esc(v.id)}">Edit</button></p></div>`).join('') || '<p class="empty">No vessels yet.</p>'}</section>
  <section class="card"><h2>Data</h2>
    <p>Records are stored in this browser only (local storage; photos in IndexedDB). Nothing is sent to a server. Export regularly, and import the file on another computer to move the register.</p>
    <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-export>Export everything (JSON)</button><label class="btn">Import JSON<input type="file" accept="application/json,.json" hidden data-import /></label><a class="btn" href="/ncr/">CSV from the register</a>
      <button type="button" class="btn" data-demo>Load demonstration data</button><button type="button" class="btn danger" data-clear>Clear NCRs and equipment</button></div>
    <p class="fine">${s.ncrs.length} NCRs · ${s.equipment.length} equipment items. Photos are not included in the JSON export.</p></section>`;
}
function editVessel(v?: Vessel) {
  const x: Vessel = v ?? { id: `v${Date.now().toString(36)}`, name: '', hull: '', type: '', lbp: 100, frames: 160, spacing: 0.65, erFwd: 34, collision: 150, blocks: [], classSociety: '' };
  const i = (k: string, l: string, val: unknown, t = 'text', hint = '') => `<label class="f">${l}${hint ? ` <span class="hint">${hint}</span>` : ''}<input type="${t}" name="${k}" value="${esc(val ?? '')}" ${t === 'number' ? 'step="any" min="0"' : ''} /></label>`;
  const sec = v?.blocks.length ? Math.round(v.blocks.filter((b) => b.tier === 1 && b.code.startsWith('M')).reduce((t, b) => t + (b.fr1 - b.fr0), 0) / Math.max(1, v.blocks.filter((b) => b.tier === 1 && b.code.startsWith('M')).length)) : 16;
  openDrawer({
    title: v ? `Edit ${v.name}` : 'Add vessel',
    body: `<div class="fgrid">${i('name', 'Name *', x.name)}${i('hull', 'Hull / yard no. *', x.hull)}${i('type', 'Type', x.type)}${i('classSociety', 'Class society', x.classSociety)}${i('lbp', 'LBP (m)', x.lbp, 'number')}${i('frames', 'Frames, AP to FP *', x.frames, 'number')}${i('spacing', 'Frame spacing (m)', x.spacing, 'number')}${i('erFwd', 'ER forward bulkhead frame', x.erFwd, 'number')}${i('collision', 'Collision bulkhead frame', x.collision, 'number')}${i('sec', 'Frames per block section', sec, 'number', 'typ. 12–20')}</div>
      <p class="fine">Blocks are generated as aft (A), midbody (M) and fore (F) sections, each split into double bottom, side and deck tiers, plus two deckhouse blocks. ${v ? 'Changing frames or sections regenerates the block codes; NCRs keep the code they were raised with.' : ''}</p><div data-prev></div>`,
    onOpen: (dr) => {
      const prev = () => { const f = formVals(dr.querySelector('form')!); const t = { ...x, frames: +f.frames || x.frames, erFwd: +f.erFwd || x.erFwd, collision: +f.collision || x.collision, spacing: +f.spacing || x.spacing, lbp: +f.lbp || x.lbp, name: f.name }; t.blocks = makeBlocks(t, +f.sec || 16); dr.querySelector('[data-prev]')!.innerHTML = hullProfile(t, { label: 'Preview', compact: true, W: 520 }); };
      dr.addEventListener('input', prev); prev();
    },
    onSave: (form) => {
      const f = formVals(form);
      if (!f.name || !f.hull || !(+f.frames > 10)) return 'Name, hull number and frames are required.';
      if (!(+f.erFwd > 0 && +f.erFwd < +f.collision && +f.collision < +f.frames)) return 'Frames must run: 0 < ER bulkhead < collision bulkhead < FP.';
      const nv: Vessel = { ...x, name: f.name, hull: f.hull, type: f.type, classSociety: f.classSociety, lbp: +f.lbp, frames: +f.frames, spacing: +f.spacing, erFwd: +f.erFwd, collision: +f.collision, blocks: [] };
      nv.blocks = makeBlocks(nv, +f.sec || 16); upsertVessel(nv); toast('Vessel saved');
    },
    onDelete: v ? () => { const n = load().ncrs.filter((x) => x.vessel === v.id).length; if (n) { alert(`${v.name} has ${n} NCRs. Delete or move them first.`); return false; } if (!confirm(`Delete ${v.name}?`)) return false; deleteVessel(v.id); } : undefined,
  });
}
export function init() {
  render(); addEventListener('st:data', render);
  const app = $('#app');
  app.addEventListener('submit', (e) => { const f = e.target as HTMLFormElement; if (!f.matches('[data-yard]')) return; e.preventDefault(); const v = formVals(f), s = load(); s.settings = { yard: v.yard || 'My shipyard', currency: v.currency as Currency, prefix: (v.prefix || 'NCR').toUpperCase().replace(/[^A-Z0-9]/g, ''), rate: +v.rate || 0 }; save(s); toast('Saved'); });
  app.addEventListener('click', (e) => {
    const el = e.target as HTMLElement, s = load();
    if (el.closest('[data-addv]')) editVessel();
    const ev = el.closest<HTMLElement>('[data-editv]'); if (ev) editVessel(s.vessels.find((v) => v.id === ev.dataset.editv));
    if (el.closest('[data-export]')) download(`shiptrace-${todayIso()}.json`, JSON.stringify(s, null, 1));
    if (el.closest('[data-demo]') && confirm('Replace everything in this browser with the demonstration data?')) { resetDemo(); toast('Demonstration data loaded'); }
    if (el.closest('[data-clear]') && confirm('Delete every NCR and equipment item in this browser? Vessels and settings are kept. Export first if you need a copy.')) { clearAll(); toast('Cleared'); }
  });
  app.addEventListener('change', async (e) => {
    const el = e.target as HTMLInputElement; if (!el.matches('[data-import]') || !el.files?.[0]) return;
    try { const txt = await el.files[0].text(); if (!confirm('Replace everything in this browser with this file?')) return; importJson(txt); toast('Imported'); } catch (err) { alert((err as Error).message); }
    el.value = '';
  });
}
