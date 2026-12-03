/** Acceptance checks: ISO 5817 weld imperfections, IACS Rec. 47 hull tolerances, coating DFT (PSPC 90/10, ISO 19840 80/20). */
import { ISO5817, check5817, buttMisalign, cruciform, undercut, edgeGap, FAIRNESS, dftCheck, type Member } from '../../lib/tol';
import { weldSketch } from '../../lib/diagrams';
import { histogram } from '../../lib/charts';
import { esc } from '../../lib/fmt';
import { $ } from '../ui';

const num = (el: HTMLElement, k: string) => parseFloat((el.querySelector(`[name="${k}"]`) as HTMLInputElement)?.value);
const raise = (p: Record<string, string | number>) => `/ncr/new/?${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`;
const fmt = (x: number | null) => (x === null ? 'not permitted' : x === Infinity ? 'no limit' : `${(+x.toFixed(2)).toString()} mm`);

function weld(host: HTMLElement) {
  const code = (host.querySelector('[name=imp]') as HTMLSelectElement).value, imp = ISO5817.find((x) => x.code === code)!;
  const p = { t: num(host, 't'), b: num(host, 'b'), a: num(host, 'a'), s: num(host, 's') }, h = num(host, 'h');
  host.querySelectorAll<HTMLElement>('[data-in]').forEach((el) => { el.hidden = !imp.inputs.includes(el.dataset.in as 't'); });
  host.querySelector<HTMLElement>('[data-hrow]')!.hidden = !imp.inputs.length;
  const out = host.querySelector<HTMLElement>('[data-out]')!;
  host.querySelector<HTMLElement>('[data-sketch]')!.innerHTML = weldSketch(code);
  if (imp.inputs.some((k) => !(p[k] > 0)) || (imp.inputs.length && !(h >= 0))) { out.innerHTML = '<p class="muted">Enter the dimensions and the measured value.</p>'; return; }
  if (imp.inputs.includes('t') && p.t <= 3) { out.innerHTML = '<div class="verdict warn">These limits are for t > 3 mm. Thin material (0.5–3 mm) has different limits in ISO 5817.</div>'; return; }
  const res = check5817(imp, p, imp.inputs.length ? h : 0), best = res.find((r) => r.ok);
  out.innerHTML = `<div class="lvl">${res.map((r) => `<div class="${r.ok ? 'ok' : 'no'}"><small>Level ${r.lv}${r.lv === 'B' ? ' · stringent' : r.lv === 'C' ? ' · intermediate' : ' · moderate'}</small><b>${r.ok ? 'Pass' : 'Fail'}</b><small>limit ${fmt(r.limit)}</small></div>`).join('')}</div>
    <div class="verdict ${best ? (best.lv === 'D' ? 'warn' : 'ok') : 'bad'}" style="margin-top:10px">${best ? `Meets quality level ${best.lv}${best.lv !== 'B' ? ` — not ${best.lv === 'C' ? 'B' : 'B or C'}` : ' and every lower level'}.` : 'Does not meet any quality level: repair required.'}</div>
    ${imp.note ? `<p class="fine">${esc(imp.note)}</p>` : ''}
    ${!best || best.lv !== 'B' ? `<p class="fine"><a href="${raise({ cat: 'Weld', sub: `${imp.code} ${imp.name}`, m_param: imp.measure, m_value: h, m_limit: (res.find((r) => r.lv === 'C')?.limit ?? 0) as number, m_unit: 'mm', m_ref: `ISO 5817 level C, ${imp.code}` })}">Raise an NCR with this measurement</a></p>` : ''}`;
}

function hull(host: HTMLElement) {
  const kind = (host.querySelector('[name=hk]') as HTMLSelectElement).value, m = (host.querySelector('[name=mem]') as HTMLSelectElement).value as Member;
  const t = num(host, 'ht'), v = num(host, 'hv');
  host.querySelectorAll<HTMLElement>('[data-hk]').forEach((el) => { el.hidden = !el.dataset.hk!.split(' ').includes(kind); });
  const lbl = host.querySelector<HTMLElement>('[data-vlabel]')!;
  lbl.textContent = ({ butt: 'Misalignment a (mm)', cruc: 'Misalignment a (mm)', uc: 'Undercut depth D (mm)', gapb: 'Gap G (mm)', gapf: 'Gap G (mm)', fair: 'Deflection (mm)' } as Record<string, string>)[kind];
  const out = host.querySelector<HTMLElement>('[data-hout]')!;
  if (!(v >= 0) || (['butt', 'cruc', 'gapb', 'gapf'].includes(kind) && !(t > 0))) { out.innerHTML = '<p class="muted">Enter the values.</p>'; return; }
  let ok = false, text = '', lim = 0, ref = '', param = '';
  if (kind === 'butt') { const r = buttMisalign(t, v, m); ok = r.ok; lim = r.std; param = 'Butt misalignment'; ref = `IACS Rec. 47 Table 7.1, ${m} member, a ≤ ${m === 'strength' ? '0.15' : '0.2'} t, max 4 mm`; text = `Standard: a ≤ ${r.std.toFixed(1)} mm. ${r.remedy}`; }
  if (kind === 'cruc') { const r = cruciform(t, v, m); ok = r.ok; lim = r.std; param = 'Cruciform misalignment'; ref = `IACS Rec. 47 Table 7.1, ${m} member, a ≤ t₁/${m === 'strength' ? 3 : 2}`; text = `Standard: a ≤ ${r.std.toFixed(1)} mm (t₁ = ${t} mm). ${r.remedy}`; }
  if (kind === 'uc') { const k = (host.querySelector('[name=uck]') as HTMLSelectElement).value as 'butt-strength'; const r = undercut(v, k); ok = r.ok; lim = r.std; param = 'Undercut depth'; ref = 'IACS Rec. 47 Table 8.5'; text = `Standard: D ≤ ${r.std} mm. ${r.remedy}`; }
  if (kind === 'gapb' || kind === 'gapf') { const r = edgeGap(v, kind === 'gapb' ? 'butt' : 'fillet', t); ok = r.okLimit; lim = r.lim; param = kind === 'gapb' ? 'Butt edge gap' : 'Fillet root gap'; ref = `IACS Rec. 47 ${kind === 'gapb' ? 'Table 8.1' : 'Table 8.3'}`; text = `Standard G ≤ ${r.std} mm, limit ${r.lim} mm. ${r.ok ? 'Within standard.' : r.okLimit ? 'Beyond standard but within the limit range: acceptable.' : r.remedy}`; }
  if (kind === 'fair') { const row = FAIRNESS[+(host.querySelector('[name=fz]') as HTMLSelectElement).value]; ok = v <= row[2]; lim = row[2]; param = 'Plate fairness between frames'; ref = `IACS Rec. 47 Table 6.10, ${row[0]}`; text = `${row[0]}: standard ${row[1]} mm, limit ${row[2]} mm. ${v <= row[1] ? 'Within standard.' : v <= row[2] ? 'Beyond standard, within limit: acceptable.' : 'Beyond the limit: fair the plating (heat or mechanical) and re-measure.'}`; }
  out.innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${ok ? 'Acceptable' : 'Not acceptable'}</div><p>${esc(text)}</p><p class="fine">${esc(ref)}</p>${!ok ? `<p class="fine"><a href="${raise({ cat: 'Alignment & fairness', m_param: param, m_value: v, m_limit: +lim.toFixed(2), m_unit: 'mm', m_ref: ref, ...(kind === 'uc' ? { cat: 'Weld', sub: '5011 Undercut, continuous' } : {}) })}">Raise an NCR with this measurement</a></p>` : ''}`;
}

function dft(host: HTMLElement) {
  const nd = num(host, 'ndft'), rule = (host.querySelector('[name=rule]') as HTMLSelectElement).value as '90/10' | '80/20', mx = num(host, 'dmax') || 3 * nd;
  const vals = ((host.querySelector('[name=readings]') as HTMLTextAreaElement).value.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const out = host.querySelector<HTMLElement>('[data-dout]')!;
  if (!(nd > 0) || vals.length < 5) { out.innerHTML = '<p class="muted">Enter the NDFT and at least 5 readings.</p>'; return; }
  const r = dftCheck(vals, nd, rule, mx), lowF = rule === '90/10' ? 0.9 : 0.8;
  out.innerHTML = `<div class="verdict ${r.pass ? 'ok' : 'bad'}">${r.pass ? 'Passes' : 'Fails'} the ${rule} rule</div>
    <ul class="list" style="margin-top:8px">${r.checks.map((c) => `<li><span class="when">${c.ok ? '✓ pass' : '✗ fail'}</span><span>${esc(c.text)}</span></li>`).join('')}</ul>
    <div class="grid g4" style="margin-top:10px"><div class="kpi"><span>Readings</span><strong>${r.n}</strong></div><div class="kpi"><span>Mean</span><strong>${r.mean.toFixed(0)}</strong><small>σ ${r.sd.toFixed(0)} µm</small></div><div class="kpi"><span>Min / max</span><strong>${r.min} / ${r.max}</strong></div><div class="kpi ${r.belowFrac > (rule === '90/10' ? 0.1 : 0.2) ? 'bad' : ''}"><span>Below NDFT</span><strong>${(r.belowFrac * 100).toFixed(0)} %</strong></div></div>
    ${histogram(vals, [{ v: nd, label: `NDFT ${nd}`, cls: 'ref-n' }, { v: lowF * nd, label: `${lowF} × NDFT`, cls: 'ref-l' }, { v: mx, label: `max ${mx}`, cls: 'ref-m' }], { label: 'Distribution of DFT readings', unit: 'µm' })}
    ${!r.pass ? `<p class="fine"><a href="${raise({ cat: 'Coating', ...(r.under > 0 || r.belowFrac > (rule === '90/10' ? 0.1 : 0.2) || (rule === '80/20' && r.mean < nd) ? { sub: 'DFT below specification', m_param: 'DFT lowest reading', m_min: 1, m_value: r.min, m_limit: Math.round(lowF * nd) } : { sub: 'DFT above maximum', m_param: 'DFT highest reading', m_value: r.max, m_limit: mx }), m_unit: 'µm', m_ref: rule === '90/10' ? `IMO PSPC MSC.215(82) 90/10 rule, NDFT ${nd} µm` : `ISO 19840 80/20 rule, NDFT ${nd} µm` })}">Raise an NCR with this survey</a></p>` : ''}`;
}

export function init() {
  const w = $('[data-tool=weld]'), h = $('[data-tool=hull]'), d = $('[data-tool=dft]');
  w.querySelector('[name=imp]')!.innerHTML = ISO5817.map((x) => `<option value="${x.code}"${x.code === '5011' ? ' selected' : ''}>${x.code} ${esc(x.name)}</option>`).join('');
  h.querySelector('[name=fz]')!.innerHTML = FAIRNESS.map(([n], i) => `<option value="${i}">${esc(n)}</option>`).join('');
  const run = () => { weld(w); hull(h); dft(d); };
  for (const el of [w, h, d]) { el.addEventListener('input', run); el.addEventListener('change', run); }
  d.querySelector<HTMLElement>('[data-sample]')?.addEventListener('click', () => {
    const r: number[] = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) r.push(Math.round(340 + (rnd() + rnd() + rnd() - 1.5) * 70));
    r[4] = 276; r[17] = 281; r[33] = 295;
    (d.querySelector('[name=readings]') as HTMLTextAreaElement).value = r.join(' '); run();
  });
  const tabs = document.querySelectorAll<HTMLElement>('[data-tt]');
  const show = (k: string) => { tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tt === k))); [w, h, d].forEach((el) => { el.hidden = el.dataset.tool !== k; }); history.replaceState(null, '', `#${k}`); };
  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tt!)));
  const fromHash = () => show(['weld', 'hull', 'dft'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'weld');
  fromHash(); addEventListener('hashchange', fromHash);
  run();
}
