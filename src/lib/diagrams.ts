/** Diagrams: Ishikawa (fishbone), NCR lifecycle, weld measurement sketches. */
import { esc } from './fmt';
import type { Cause, Cause6M } from './types';
import { SIX_M } from './catalog';

const wrap = (s: string, n: number) => { const w = s.split(/\s+/), out: string[] = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > n) { if (cur) out.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); } if (cur) out.push(cur); return out; };

/** Ishikawa diagram with the six Ms; the primary cause's bone is highlighted */
export function fishbone(problem: string, causes: Cause[], primary?: Cause6M, W = 900) {
  const H = 380, spineY = H / 2, headX = W - 190, x0 = 30;
  const g: string[] = [`<line x1="${x0}" x2="${headX}" y1="${spineY}" y2="${spineY}" class="fb-spine"/><path d="M${headX},${spineY} l-14,-8 v16z" class="fb-arrow"/>`];
  const head = wrap(problem, 22).slice(0, 5);
  g.push(`<rect x="${headX + 6}" y="${spineY - 12 - head.length * 8}" width="172" height="${24 + head.length * 16}" rx="10" class="fb-head"/>`);
  head.forEach((l, i) => g.push(`<text x="${headX + 92}" y="${spineY - head.length * 8 + 6 + i * 16}" class="fb-ht">${esc(l)}</text>`));
  const span = (headX - x0 - 40) / 3;
  SIX_M.forEach((m, i) => {
    const up = i < 3, col = i % 3, xe = x0 + 40 + span * (col + 1) - 10, xs = xe - 90, ye = spineY, ys = up ? 34 : H - 34;
    const on = primary === m;
    g.push(`<line x1="${xs}" y1="${ys}" x2="${xe}" y2="${ye}" class="fb-bone${on ? ' on' : ''}"/><text x="${xs}" y="${up ? ys - 10 : ys + 20}" class="fb-cat${on ? ' on' : ''}">${m}</text>`);
    const list = causes.filter((c) => c.cat === m).slice(0, 4);
    list.forEach((c, k) => {
      const f = (k + 1) / (list.length + 1), x = xs + (xe - xs) * f, y = ys + (ye - ys) * f;
      g.push(`<line x1="${x - 70}" y1="${y}" x2="${x}" y2="${y}" class="fb-twig"/>`);
      wrap(c.text, 24).slice(0, 2).forEach((l, j) => g.push(`<text x="${x - 72}" y="${y - 4 + j * 12 - (wrap(c.text, 24).length > 1 ? 6 : 0)}" class="fb-t">${esc(l)}</text>`));
    });
    if (!list.length) g.push(`<text x="${(xs + xe) / 2 - 40}" y="${(ys + ye) / 2}" class="fb-none">—</text>`);
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="fb" role="img" aria-label="${esc(`Cause and effect diagram for: ${problem}`)}">${g.join('')}</svg>`;
}

/** NCR lifecycle stepper */
export function lifecycle(stages: string[], current: number, dates: (string | undefined)[], hints: string[]) {
  return `<ol class="life">${stages.map((s, i) => `<li class="${i < current ? 'done' : i === current ? 'cur' : ''}" data-tip="${esc(hints[i])}"><span class="ld">${i < current ? '✓' : i + 1}</span><span class="ln2">${esc(s)}</span><small>${esc(dates[i] ?? '')}</small></li>`).join('')}</ol>`;
}

/** cross-section sketches showing what is measured for an imperfection */
export function weldSketch(code: string) {
  const W = 300, H = 150, plate = 'class="ws-plate"', weld = 'class="ws-weld"', dim = 'class="ws-dim"';
  const arrowV = (x: number, y0: number, y1: number, lbl: string) => `<line x1="${x}" x2="${x}" y1="${y0}" y2="${y1}" ${dim} marker-start="url(#wa)" marker-end="url(#wa)"/><text x="${x + 6}" y="${(y0 + y1) / 2 + 4}" class="ws-l">${lbl}</text>`;
  const arrowH = (y: number, x0: number, x1: number, lbl: string) => `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" ${dim} marker-start="url(#wa)" marker-end="url(#wa)"/><text x="${(x0 + x1) / 2}" y="${y - 6}" class="ws-l mid">${lbl}</text>`;
  const defs = `<defs><marker id="wa" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9z" class="ws-ah"/></marker></defs>`;
  const butt = (cap = 'M120,60 Q150,42 180,60') => `<rect x="20" y="60" width="118" height="40" ${plate}/><rect x="162" y="60" width="118" height="40" ${plate}/><path d="M138,60 L162,60 L156,100 L144,100Z ${cap}" ${weld}/>`;
  let body = '';
  switch (code) {
    case '5011': case '5012': body = `<rect x="20" y="60" width="260" height="40" ${plate}/><path d="M120,60 Q150,46 180,60 Z" ${weld}/><path d="M180,60 q4,8 10,0" class="ws-def"/>${arrowV(196, 60, 68, 'h')}<text x="20" y="40" class="ws-l">Undercut at the weld toe — depth h, plate t</text>${arrowV(30, 60, 100, 't')}`; break;
    case '502': body = `${butt('M120,60 Q150,30 180,60')}${arrowV(150, 37, 60, 'h')}${arrowH(122, 120, 180, 'b')}<text x="20" y="22" class="ws-l">Excess weld metal — height h over face width b</text>`; break;
    case '503': case '5213': case '5214': case '512': body = `<rect x="40" y="100" width="230" height="22" ${plate}/><rect x="40" y="20" width="22" height="80" ${plate}/><path d="M62,100 L62,52 L110,100Z" ${weld}/><line x1="62" y1="100" x2="86" y2="76" ${dim} marker-start="url(#wa)" marker-end="url(#wa)"/><text x="88" y="74" class="ws-l">a (throat)</text>${arrowH(138, 62, 110, 'z (leg)')}<text x="130" y="40" class="ws-l">Fillet weld: throat a, leg z</text>`; break;
    case '507': body = `<rect x="20" y="60" width="128" height="34" ${plate}/><rect x="152" y="66" width="128" height="34" ${plate}/>${arrowV(290, 60, 66, 'h')}<text x="20" y="40" class="ws-l">Linear misalignment h between plate surfaces</text>${arrowV(30, 60, 94, 't')}`; break;
    case '504': case '515': body = `${butt()}<path d="M144,100 Q150,${code === '504' ? 116 : 92} 156,100" class="ws-def"/>${arrowV(166, 100, code === '504' ? 112 : 94, 'h')}<text x="20" y="40" class="ws-l">${code === '504' ? 'Excess penetration h at the root' : 'Root concavity h'}</text>`; break;
    default: body = `${butt()}<text x="20" y="40" class="ws-l">Butt weld, plate thickness t</text>${arrowV(30, 60, 100, 't')}`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="ws" role="img" aria-label="Sketch of what is measured">${defs}${body}</svg>`;
}
