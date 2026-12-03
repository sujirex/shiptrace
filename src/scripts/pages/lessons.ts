/** Recurring defects and the lessons library: patterns across vessels, their timeline, and a printable pre-work checklist. */
import { load, ncrOf } from '../store';
import { patterns, todayIso, daysBetween } from '../../lib/qa';
import { CATEGORIES, TIER_NAME, blockOf } from '../../lib/catalog';
import { esc } from '../../lib/fmt';
import { money, vName, ncrLink, demoBanner } from '../common';
import { $, download } from '../ui';
import type { Category } from '../../lib/types';

let cat = '', q = '';
function timeline(ids: string[], first: string) {
  const W = 520, H = 34, today = todayIso(), span = Math.max(30, daysBetween(first, today)) * 1.02;
  const dots = ids.map((id) => ncrOf(id)!).filter(Boolean).map((n) => { const x = 8 + ((W - 16) * daysBetween(first, n.raisedDate)) / span; return `<a href="${ncrLink(n)}" aria-label="${esc(`${n.id}, ${n.raisedDate}`)}"><circle cx="${x.toFixed(1)}" cy="15" r="5" class="tl-dot ${n.severity}" data-tip="${esc(`${n.id} · ${n.raisedDate}\n${vName(n.vessel)} · ${n.block ?? ''}`)}"/></a>`; });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg tl" role="group" aria-label="Occurrences over time"><line x1="8" x2="${W - 8}" y1="15" y2="15" class="axis"/>${dots.join('')}<text x="8" y="${H - 1}" class="tick">${esc(first)}</text><text x="${W - 8}" y="${H - 1}" class="tick end">today</text></svg>`;
}
function render() {
  const s = load(), all = s.ncrs.filter((n) => n.stage !== 'Cancelled');
  const pats = patterns(all);
  const lessons = all.filter((n) => n.lesson && (!cat || n.category === cat) && (!q || `${n.lesson} ${n.subtype} ${n.category}`.toLowerCase().includes(q.toLowerCase())));
  const uniq = new Map<string, typeof lessons>();
  for (const n of lessons) uniq.set(n.lesson!, [...(uniq.get(n.lesson!) ?? []), n]);
  $('#app').innerHTML = `${demoBanner()}<section class="card"><div class="ch"><h2>Recurring defects <small>same defect type three or more times within 12 months</small></h2></div>
    ${pats.length ? `<div class="pat">${pats.map((p) => {
      const last = ncrOf(p.ids[0]), tiers = [...new Set(p.blocks.map((b) => blockOf(s.vessels.find((v) => v.id === all.find((n) => n.block === b)?.vessel), b)?.tier))].filter((t) => t != null) as (0 | 1 | 2 | 3)[];
      return `<article id="${esc(p.key)}" class="${p.active ? 'active' : ''}"><h3>${esc(p.subtype || p.category)} ${p.active ? '<span class="chip bad">active</span>' : '<span class="chip ok">quiet 90 d</span>'}</h3>
      <div class="meta"><span><b>${p.n}</b> NCRs</span><span>${p.vessels.length} vessel${p.vessels.length > 1 ? 's' : ''}: ${p.vessels.map((v) => esc(vName(v))).join(', ')}</span><span>${esc(tiers.map((t) => TIER_NAME[t]).join(', ') || '—')}</span><span>${p.open} open</span><span>${money(p.cost)} rework</span>${p.cause ? `<span>usual cause: <b>${esc(p.cause)}</b></span>` : ''}</div>
      ${timeline(p.ids, p.first)}
      ${p.lessons.length ? p.lessons.map((l) => `<div class="lesson">${esc(l)}</div>`).join('') : '<p class="fine">No lesson recorded yet — add one when the next of these closes.</p>'}
      ${last?.corrective ? `<p class="fine">Latest corrective action: ${esc(last.corrective)}</p>` : ''}
      <p class="fine"><a href="/ncr/?q=${encodeURIComponent(p.subtype || p.category)}">Open these NCRs</a></p></article>`;
    }).join('')}</div>` : '<p class="empty">No recurring defects yet.</p>'}</section>
  <section class="card"><div class="ch"><h2>Lessons library</h2><div class="r"><input type="search" data-q value="${esc(q)}" placeholder="Search lessons" aria-label="Search lessons" style="width:200px" /><select data-cat aria-label="Category"><option value="">All categories</option>${CATEGORIES.map((c) => `<option${c === cat ? ' selected' : ''}>${c}</option>`).join('')}</select><button type="button" class="btn sm" data-check>Pre-work checklist</button></div></div>
    ${uniq.size ? `<div class="tw"><table class="t"><thead><tr><th scope="col">Lesson</th><th scope="col">Defect</th><th scope="col" class="n">Times</th><th scope="col">Last</th></tr></thead><tbody>${[...uniq.entries()].sort((a, b) => b[1].length - a[1].length).map(([l, ns]) => `<tr><td>${esc(l)}</td><td>${esc(ns[0].subtype ?? ns[0].category)}<span class="sub">${esc(ns[0].category)}</span></td><td class="n">${ns.length}</td><td class="mono d"><a href="${ncrLink(ns[0])}">${esc(ns[0].id)}</a></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">No lessons match.</p>'}
    <p class="fine">Lessons come from closed NCRs. The checklist collects them for a category, to brief a team before work starts on the next block or vessel.</p></section>`;
}
export function init() {
  render(); addEventListener('st:data', render);
  const app = $('#app');
  let t = 0;
  app.addEventListener('input', (e) => { const el = e.target as HTMLInputElement; if (el.matches('[data-q]')) { clearTimeout(t); t = window.setTimeout(() => { q = el.value; render(); const n = app.querySelector<HTMLInputElement>('[data-q]')!; n.focus(); n.setSelectionRange(q.length, q.length); }, 250); } });
  app.addEventListener('change', (e) => { const el = e.target as HTMLSelectElement; if (el.matches('[data-cat]')) { cat = el.value; render(); } });
  app.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-check]')) return;
    const s = load(), ls = [...new Set(s.ncrs.filter((n) => n.lesson && (!cat || n.category === (cat as Category))).map((n) => n.lesson!))];
    const txt = `${s.settings.yard} — pre-work checklist${cat ? `: ${cat}` : ''}\nFrom lessons learned in ShipTrace, ${todayIso()}\n\n${ls.map((l) => `[ ] ${l}`).join('\n')}\n\nBriefed by: ____________   Date: ________   Team: ____________\n`;
    download(`checklist${cat ? '-' + cat.toLowerCase().replace(/\W+/g, '-') : ''}.txt`, txt, 'text/plain');
  });
}
