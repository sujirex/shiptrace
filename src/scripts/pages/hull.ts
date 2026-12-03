/** Hull defect map: profile of the chosen vessel with every block shaded by its defect score; click a block for its NCRs. */
import { load } from '../store';
import { blockRisk, isOpen, daysBetween, todayIso, pareto } from '../../lib/qa';
import { TIER_NAME } from '../../lib/catalog';
import { hullProfile } from '../../lib/hull';
import { esc } from '../../lib/fmt';
import { sevChip, stgChip, ncrLink, qs } from '../common';
import { $ } from '../ui';
import type { Tier } from '../../lib/types';

let ves = qs('v'), sel: string | null = qs('block') || null, period = 365, openOnly = false;
function render() {
  const s = load(), v = s.vessels.find((x) => x.id === ves) ?? s.vessels[0]; if (!v) { $('#app').innerHTML = '<p class="empty">Add a vessel first.</p>'; return; }
  ves = v.id;
  const today = todayIso(), list = s.ncrs.filter((n) => n.vessel === v.id && n.stage !== 'Cancelled' && (!period || daysBetween(n.raisedDate, today) <= period) && (!openOnly || isOpen(n)));
  const score = blockRisk(list, v.id), ranked = [...score.entries()].sort((a, b) => b[1].score - a[1].score);
  const inBlock = sel ? list.filter((n) => n.block === sel) : [];
  const b = v.blocks.find((x) => x.code === sel);
  const tiers = ([0, 1, 2, 3] as Tier[]).map((t) => ({ t, n: list.filter((n) => v.blocks.find((x) => x.code === n.block)?.tier === t).length }));
  $('#app').innerHTML = `<div class="filters">
    <select data-v aria-label="Vessel">${s.vessels.map((x) => `<option value="${esc(x.id)}"${x.id === v.id ? ' selected' : ''}>${esc(x.hull)} ${esc(x.name)}</option>`).join('')}</select>
    <div class="seg" role="group" aria-label="Period">${[[90, '90 days'], [365, '12 months'], [0, 'All']].map(([d, l]) => `<button type="button" data-p="${d}" aria-pressed="${period === d}">${l}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" data-open ${openOnly ? 'checked' : ''} /> Open only</label>
    <span class="count">${list.length} NCRs · ${esc(v.type)} · ${v.blocks.length} blocks</span></div>
  <section class="card"><div class="ch"><h2>${esc(v.name)} <small>profile, blocks shaded by defect score</small></h2><div class="r"><span class="seqkey">fewer <i style="background:var(--q0);border:1px solid var(--border)"></i>${[1, 2, 3, 4, 5, 6].map((q) => `<i style="background:var(--q${q})"></i>`).join('')} more</span></div></div>
    <div class="scroll-x" data-label="Hull profile"><div style="min-width:760px">${hullProfile(v, { score, selected: sel, label: `Hull defect map of ${v.name}: blocks shaded by severity-weighted, time-decayed NCR count` })}</div></div>
    <p class="fine">Score = Σ severity weight (critical 5, major 3, minor 1) × ½^(age / 120 days), × 1.5 while open. A dot after a block code means it has open NCRs. Click or press Enter on a block.</p></section>
  <div class="grid g21">
    <section class="card" aria-live="polite">${b ? `<div class="ch"><h2>Block ${esc(b.code)} <small>Fr ${b.fr0}–${b.fr1} · ${esc(b.name ?? TIER_NAME[b.tier])}</small></h2><div class="r"><a class="btn sm" href="/ncr/new/?v=${v.id}&block=${encodeURIComponent(b.code)}">Raise NCR here</a><a class="btn sm" href="/ncr/?v=${v.id}&block=${encodeURIComponent(b.code)}">In register</a></div></div>
      ${inBlock.length ? `<div class="tw"><table class="t"><thead><tr><th scope="col">NCR</th><th scope="col">Defect</th><th scope="col">Severity</th><th scope="col">Stage</th><th scope="col">Raised</th></tr></thead><tbody>${inBlock.map((n) => `<tr><td><a class="mono" href="${ncrLink(n)}">${esc(n.id)}</a></td><td>${esc(n.subtype ?? n.category)}<span class="sub">${esc(n.location)}</span></td><td>${sevChip(n.severity)}</td><td>${stgChip(n)}</td><td class="mono d">${esc(n.raisedDate)}</td></tr>`).join('')}</tbody></table></div>
        <p class="fine">Most common here: ${pareto(inBlock, (n) => n.subtype ?? n.category).slice(0, 2).map((r) => `${esc(r.key)} (${r.n})`).join(', ')}.</p>` : '<p class="empty">No NCRs in this block for the chosen period.</p>'}`
      : `<h2>Pick a block</h2><p class="muted">Click a block on the profile to see its NCRs. The table on the right lists the blocks with the highest scores.</p>
        <div class="stk">${tiers.map((t) => `<div class="stk-r"><span class="stk-l" style="font-family:var(--font-sans)">${esc(TIER_NAME[t.t])}</span><span class="stk-t"><i class="k-raised" style="width:${list.length ? (t.n / list.length) * 100 : 0}%"></i></span><b class="mono">${t.n}</b></div>`).join('')}</div>`}</section>
    <section class="card"><h2>Hot blocks</h2>${ranked.length ? `<ol class="list">${ranked.slice(0, 10).map(([code, x]) => `<li><span class="when"><a href="#" data-pick="${esc(code)}">${esc(code)}</a></span><span style="flex:1">${x.n} NCR${x.n > 1 ? 's' : ''}${x.open ? `, <b>${x.open} open</b>` : ''}</span><span class="mono muted">${x.score.toFixed(1)}</span></li>`).join('')}</ol>` : '<p class="empty">No NCRs with a block for this vessel and period.</p>'}</section>
  </div>`;
}
export function init() {
  render(); addEventListener('st:data', render);
  const app = $('#app');
  const pick = (code: string) => { sel = sel === code ? null : code; history.replaceState(null, '', `?v=${ves}${sel ? `&block=${encodeURIComponent(sel)}` : ''}`); render(); };
  app.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const g = el.closest<HTMLElement>('g[data-block]'); if (g) return pick(g.dataset.block!);
    const pk = el.closest<HTMLElement>('[data-pick]'); if (pk) { e.preventDefault(); return pick(pk.dataset.pick!); }
    const p = el.closest<HTMLElement>('[data-p]'); if (p) { period = +p.dataset.p!; render(); }
  });
  app.addEventListener('keydown', (e) => { const g = (e.target as HTMLElement).closest<HTMLElement>('g[data-block]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.block!); setTimeout(() => app.querySelector<HTMLElement>(`g[data-block="${CSS.escape(g.dataset.block!)}"]`)?.focus(), 0); } });
  app.addEventListener('change', (e) => { const el = e.target as HTMLInputElement; if (el.matches('[data-v]')) { ves = el.value; sel = null; history.replaceState(null, '', `?v=${ves}`); render(); } if (el.matches('[data-open]')) { openOnly = el.checked; render(); } });
}
