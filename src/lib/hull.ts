/**
 * Ship profile (side elevation) with the block division drawn in, each block shaded by its defect score.
 * Not to scale vertically: four tiers (double bottom, side, main deck / upper hull, deckhouse) are drawn as bands.
 */
import type { Vessel, Block } from './types';
import { esc } from './fmt';
import { TIER_NAME } from './catalog';

export interface HullOpts { W?: number; score?: Map<string, { score: number; n: number; open: number }>; selected?: string | null; label: string; compact?: boolean; mark?: { fr0: number; fr1: number; block?: string } }
export function hullProfile(v: Vessel, o: HullOpts) {
  const W = o.W ?? 1000, padL = o.compact ? 40 : 76, padR = 70, top = o.compact ? 20 : 34;
  const bandH = o.compact ? [26, 46, 34, 40] : [34, 64, 46, 56];   // DB, side, upper, deckhouse
  const yBase = top + bandH[3] + bandH[2] + bandH[1] + bandH[0];
  const yT = [yBase - bandH[0], yBase - bandH[0] - bandH[1], yBase - bandH[0] - bandH[1] - bandH[2], yBase - bandH[0] - bandH[1] - bandH[2] - bandH[3]];
  const H = yBase + (o.compact ? 26 : 58);
  const X = (fr: number) => padL + ((W - padL - padR) * fr) / v.frames;
  const deck = yT[2], g: string[] = [];
  // hull outline: transom aft, raked stem forward, sheer line
  const xs = X(0), xe = X(v.frames), stem = Math.min(padR - 10, (W - padL - padR) * 0.06);
  g.push(`<path d="M${xs - 14},${deck} L${xs - 6},${yT[0] + 6} Q${xs},${yBase} ${xs + 22},${yBase} L${xe - 24},${yBase} Q${xe + stem * 0.4},${yBase} ${xe + stem * 0.7},${yT[1] + 10} L${xe + stem},${deck - 12} L${xs - 14},${deck - 2} Z" class="hull-o"/>`);
  const wl = yBase - (bandH[0] + bandH[1]) * 0.62;
  g.push(`<line x1="${xs - 8}" x2="${xe + stem + 20}" y1="${wl}" y2="${wl}" class="wl"/><text x="${xe + stem + 22}" y="${wl + 4}" class="cap">WL</text>`);
  const max = Math.max(1, ...[...(o.score?.values() ?? [])].map((s) => s.score));
  const blocks = [...v.blocks].sort((a, b) => b.tier - a.tier);
  for (const b of blocks) {
    const x0 = X(b.fr0), x1 = X(b.fr1), y0 = b.tier === 3 ? yT[3] : yT[b.tier], h = b.tier === 3 ? bandH[3] : bandH[b.tier];
    const s = o.score?.get(b.code), q = s ? Math.min(6, 1 + Math.floor((s.score / max) * 5.999)) : 0;
    const sel = o.selected === b.code || o.mark?.block === b.code;
    g.push(`<g class="blk${sel ? ' sel' : ''}" data-block="${esc(b.code)}" tabindex="0" role="button" aria-label="${esc(`Block ${b.code}, frames ${b.fr0} to ${b.fr1}, ${TIER_NAME[b.tier]}${s ? `, ${s.n} NCRs, ${s.open} open` : ', no NCRs'}`)}" data-tip="${esc(`${b.code} · Fr ${b.fr0}–${b.fr1}\n${b.name ?? TIER_NAME[b.tier]}${s ? `\n${s.n} NCR${s.n > 1 ? 's' : ''}, ${s.open} open` : '\nNo NCRs'}`)}"><rect x="${x0 + 1}" y="${y0 + 1}" width="${Math.max(2, x1 - x0 - 2)}" height="${h - 2}" rx="3" class="q${q}"/>${!o.compact && x1 - x0 > 34 ? `<text x="${(x0 + x1) / 2}" y="${y0 + h / 2 + 4}" class="blk-t${q >= 4 ? ' inv' : ''}">${esc(b.code.replace(/-(DB|S|D|H)$/, ''))}${s?.open ? '•' : ''}</text>` : ''}</g>`);
  }
  if (o.mark) { const x0 = X(o.mark.fr0), x1 = X(Math.max(o.mark.fr1, o.mark.fr0 + 0.6)); g.push(`<rect x="${x0}" y="${yT[3] - 4}" width="${Math.max(3, x1 - x0)}" height="${yBase - yT[3] + 8}" class="frmark"/>`); }
  // bulkheads
  for (const [fr, lbl] of [[v.erFwd, 'ER fwd bhd'], [v.collision, 'Collision bhd']] as [number, string][]) g.push(`<line x1="${X(fr)}" x2="${X(fr)}" y1="${deck - 6}" y2="${yBase}" class="bhd"/>${o.compact ? '' : `<text x="${X(fr)}" y="${yBase + 33}" class="cap mid">${lbl}</text>`}`);
  // frame scale
  const step = v.frames > 150 ? 20 : 10;
  for (let f = 0; f <= v.frames; f += step) g.push(`<line x1="${X(f)}" x2="${X(f)}" y1="${yBase + 2}" y2="${yBase + 7}" class="axis"/><text x="${X(f)}" y="${yBase + 19}" class="tick mid">${f}</text>`);
  if (!o.compact) {
    g.push(`<text x="${padL}" y="${H - 6}" class="cap">Frame no. · spacing ${v.spacing} m · LBP ${v.lbp} m</text>`);
    ([0, 1, 2] as const).forEach((t) => g.push(`<text x="${padL - 30}" y="${yT[t] + bandH[t] / 2 + 4}" class="cap end">${['DB', 'Side', 'Deck'][t]}</text>`));
    g.push(`<text x="${X(0)}" y="${yT[3] - 6}" class="cap">AP · aft</text><text x="${X(v.frames)}" y="${yT[3] - 6}" class="cap end">fwd · FP</text>`);
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="hull" role="group" aria-label="${esc(o.label)}">${g.join('')}</svg>`;
}
export const blockAt = (v: Vessel, fr: number, tier: Block['tier']) => v.blocks.find((b) => b.tier === tier && fr >= b.fr0 && fr < b.fr1);
