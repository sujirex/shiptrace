/** Rendering helpers shared by pages. */
import type { NCR, Store } from '../lib/types';
import { esc, money as fmtMoney, date } from '../lib/fmt';
import { isOverdue, daysBetween, todayIso } from '../lib/qa';
import { load } from './store';

export const sevChip = (s: string) => `<span class="sev ${esc(s)}">${esc(s)}</span>`;
export const stgChip = (n: NCR) => `<span class="stg ${esc(n.stage)}">${esc(n.stage)}</span>${isOverdue(n) ? ` <span class="od" title="Past target date">${daysBetween(n.targetDate, todayIso())} d late</span>` : ''}`;
export const ncrLink = (n: NCR) => `/ncr/view/?id=${encodeURIComponent(n.id)}`;
export const money = (v: number, s: Store = load()) => fmtMoney(v, s.settings.currency, 1);
export const vName = (id: string, s: Store = load()) => s.vessels.find((v) => v.id === id)?.name ?? id;
export const vShort = (id: string, s: Store = load()) => { const v = s.vessels.find((x) => x.id === id); return v ? v.hull : id; };
export { date };
export function demoBanner() {
  const s = load();
  return s.seeded ? `<div class="banner" data-no-print><span>Demonstration data: a fictional yard and three fictional vessels, so every chart has something to show. Your own records stay in this browser only.</span><a class="btn sm" href="/settings/">Start with your own yard</a></div>` : '';
}
/** vessel filter as a segmented control; returns selected id ('' = all) via callback */
export function vesselSeg(sel: string) {
  const s = load();
  return `<div class="seg" role="group" aria-label="Vessel"><button type="button" data-ves="" aria-pressed="${sel === ''}">All vessels</button>${s.vessels.map((v) => `<button type="button" data-ves="${esc(v.id)}" aria-pressed="${sel === v.id}" title="${esc(v.name)}">${esc(v.hull)}</button>`).join('')}</div>`;
}
export const qs = (k: string) => new URLSearchParams(location.search).get(k) ?? '';
