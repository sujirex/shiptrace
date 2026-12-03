import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pareto, cChart, kpis, reliability, patterns, blockRisk, nextId, isOverdue } from '../src/lib/qa';
import { ISO5817, check5817, buttMisalign, cruciform, undercut, edgeGap, dftCheck } from '../src/lib/tol';
import { sampleStore } from '../src/lib/sample';
import { makeBlocks } from '../src/lib/catalog';

const imp = (c: string) => ISO5817.find((x) => x.code === c)!;
test('ISO 5817 undercut, t = 12 mm: B 0.5, C 0.5, D 1.0', () => {
  const r = check5817(imp('5011'), { t: 12, b: 0, a: 0, s: 0 }, 0.8);
  assert.deepEqual(r.map((x) => [x.lv, x.limit, x.ok]), [['B', 0.5, false], ['C', 0.5, false], ['D', 1, true]]);
  const thin = check5817(imp('5011'), { t: 4, b: 0, a: 0, s: 0 }, 0.3);   // B 0.05t = 0.2, C 0.1t = 0.4, D 0.2t = 0.8
  assert.deepEqual(thin.map((x) => x.ok), [false, true, true]);
});
test('ISO 5817 excess weld metal and cracks', () => {
  const r = check5817(imp('502'), { t: 0, b: 20, a: 0, s: 0 }, 3.5);   // B 1+2 = 3, C 1+3 = 4, D 1+5 = 6
  assert.deepEqual(r.map((x) => x.limit), [3, 4, 6]); assert.deepEqual(r.map((x) => x.ok), [false, true, true]);
  assert.ok(check5817(imp('100'), { t: 10, b: 0, a: 0, s: 0 }, 0).every((x) => !x.ok));
  assert.equal(check5817(imp('5214'), { t: 0, b: 0, a: 5, s: 0 }, 9)[2].ok, true);   // D unlimited
});
test('IACS Rec. 47 alignment, undercut, gaps', () => {
  assert.equal(buttMisalign(16, 2.4, 'strength').ok, true); assert.equal(buttMisalign(16, 2.5, 'strength').ok, false);
  assert.equal(buttMisalign(30, 4.2, 'other').std, 4);   // capped at 4 mm
  assert.match(cruciform(15, 6, 'strength').remedy, /10 %/); assert.match(cruciform(15, 8, 'strength').remedy, /400 mm/);
  assert.equal(undercut(0.6, 'butt-strength').ok, false); assert.equal(undercut(0.6, 'fillet').ok, true); assert.match(undercut(1.2, 'fillet').remedy, /Fill/);
  assert.match(edgeGap(4, 'fillet', 12).remedy, /\+ 2\.0 mm/); assert.match(edgeGap(20, 'fillet', 20).remedy, /insert/i);
});
test('DFT 90/10 and 80/20 rules', () => {
  const ok = Array.from({ length: 50 }, (_, i) => 330 + (i % 10)); ok[0] = 300; ok[1] = 295;   // 2/50 below 320, none below 288
  assert.equal(dftCheck(ok, 320, '90/10', 960).pass, true);
  const low = [...ok]; low[2] = 280;   // one below 0.9 × NDFT
  assert.equal(dftCheck(low, 320, '90/10', 960).pass, false);
  const r = dftCheck([100, 110, 120, 85, 95, 130, 105], 100, '80/20', 300);   // 2/7 = 29 % below NDFT → fail
  assert.equal(r.pass, false); assert.equal(r.under, 0);
});
test('Pareto vital few and c-chart limits', () => {
  const p = pareto(['a', 'a', 'a', 'a', 'a', 'a', 'b', 'b', 'c', 'd'], (x) => x);
  assert.deepEqual(p.map((x) => x.vital), [true, true, false, false]); assert.equal(Math.round(p[1].cum), 80);
  const c = cChart([4, 4, 4, 4, 0], true);
  assert.equal(c.c, 4); assert.equal(c.ucl, 10); assert.equal(c.lcl, 0);
  const sig = cChart([2, 2, 2, 2, 2, 2, 2, 2, 2, 20, 3], true); assert.equal(sig.sig[9], 'beyond');
});
test('sample store is consistent', () => {
  const s = sampleStore(new Date('2026-12-03T06:00:00Z'));
  assert.equal(new Set(s.ncrs.map((n) => n.id)).size, s.ncrs.length);
  for (const n of s.ncrs) {
    const v = s.vessels.find((x) => x.id === n.vessel)!; assert.ok(v, n.id);
    assert.ok(v.blocks.some((b) => b.code === n.block), `${n.id} block ${n.block}`);
    assert.ok(n.targetDate >= n.raisedDate); if (n.closedDate) assert.ok(n.closedDate >= n.raisedDate && n.closedDate <= '2026-12-03', n.id);
    assert.equal(n.stage === 'Closed', !!n.closedDate, n.id);
  }
  const k = kpis(s.ncrs, '2026-12-03'); assert.ok(k.open > 3 && k.open < 25, `open ${k.open}`); assert.ok(k.overdue <= k.open);
  assert.ok(patterns(s.ncrs, '2026-12-03').some((p) => p.subtype.startsWith('5011')));
  assert.ok(blockRisk(s.ncrs, 'v1101', '2026-12-03').size > 3);
  assert.equal(nextId(s, '2026-12-03'), `NCR-2026-${String(s.ncrs.filter((n) => n.id.startsWith('NCR-2026-')).length + 1).padStart(4, '0')}`);
  assert.equal(isOverdue({ ...s.ncrs[0], stage: 'Raised', targetDate: '2026-01-01' }, '2026-12-03'), true);
});
test('block division covers the hull', () => {
  const b = makeBlocks({ frames: 160, erFwd: 30, collision: 150 }, 16);
  for (const t of [0, 1, 2] as const) { const r = b.filter((x) => x.tier === t).sort((a, c) => a.fr0 - c.fr0); assert.equal(r[0].fr0, 0); assert.equal(r[r.length - 1].fr1, 160); for (let i = 1; i < r.length; i++) assert.equal(r[i].fr0, r[i - 1].fr1); }
});
test('reliability: MTBF, availability, risk', () => {
  const r = reliability({ id: 'E1', area: '', tag: 'X', name: 'X', system: '', criticality: 4, inService: '2023-12-03', lastService: '2026-10-01', intervalDays: 30, failures: [{ date: '2026-06-01', text: '', downtime: 10, cost: 0 }, { date: '2025-06-01', text: '', downtime: 20, cost: 0 }] }, '2026-12-03');
  assert.equal(r.mtbf, (1095 * 24) / 2); assert.equal(r.mttr, 15); assert.ok(r.dueIn < 0); assert.equal(r.L, 4); assert.equal(r.risk, 16);   // 0.67 failures/yr → 3, overdue → 4
});
