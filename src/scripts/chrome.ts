/** App chrome: yard name in the header, overdue badge in the nav, quick search, "/" shortcut. */
import { load } from './store';
import { isOverdue } from '../lib/qa';

export function initChrome() {
  const paint = () => {
    const s = load(), od = s.ncrs.filter((n) => isOverdue(n)).length;
    const b = document.querySelector<HTMLElement>('[data-overdue-badge]');
    if (b) { b.textContent = od ? String(od) : ''; b.title = od ? `${od} overdue` : ''; }
    const y = document.querySelector<HTMLElement>('[data-yard]'); if (y && s.settings.yard) y.textContent = s.settings.yard;
  };
  paint(); addEventListener('st:data', paint);
  const f = document.querySelector<HTMLFormElement>('[data-qsearch]');
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); f?.querySelector('input')?.focus(); }
  });
  // on the register page the box filters in place
  if (location.pathname.startsWith('/ncr/') && location.pathname.split('/').filter(Boolean).length === 1) {
    f?.addEventListener('submit', (e) => { e.preventDefault(); dispatchEvent(new CustomEvent('st:q', { detail: f.querySelector('input')!.value })); });
  }
}
