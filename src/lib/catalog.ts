/** Reference lists: defect categories and sub-types, ISO 6520-1 weld imperfections, departments, vessel block templates. */
import type { Block, Category, Cause6M, Disposition, Severity, Source, Stage, Tier, Vessel } from './types';

export const CATEGORIES: Category[] = ['Weld', 'Alignment & fairness', 'Material', 'Piping', 'Coating', 'Outfitting', 'Electrical', 'Machinery', 'Dimensional', 'Documentation'];
export const SEVERITIES: Severity[] = ['Critical', 'Major', 'Minor'];
export const STAGES: Stage[] = ['Raised', 'Contained', 'Corrected', 'Verified', 'Closed'];
export const DISPOSITIONS: Disposition[] = ['Pending', 'Rework', 'Repair', 'Use as is (concession)', 'Reject / scrap', 'Return to supplier'];
export const SOURCES: Source[] = ['Internal QA', 'Class survey', 'Owner inspection', 'Receiving inspection', 'Sea / dock trial', 'Sub-contractor'];
export const SIX_M: Cause6M[] = ['Man', 'Machine', 'Method', 'Material', 'Measurement', 'Environment'];
export const SIX_M_HINT: Record<Cause6M, string> = {
  Man: 'Skill, qualification, fatigue, supervision', Machine: 'Welding sets, tools, cranes, test rigs', Method: 'Procedure, WPS, sequence, design detail',
  Material: 'Plate, consumables, pipes, paint, bought-in parts', Measurement: 'Gauges, calibration, inspection plan, NDT coverage', Environment: 'Humidity, temperature, wind, access, lighting',
};
export const DEPARTMENTS = ['Hull fabrication', 'Hull erection', 'Welding', 'Pipe shop', 'Outfitting', 'Painting', 'Electrical', 'Machinery', 'Design office', 'Stores & purchase', 'Sub-contractor'];
export const SEVERITY_HINT: Record<Severity, string> = {
  Critical: 'Affects strength, watertightness, safety or class approval; work on the item stops until dispositioned',
  Major: 'Fails a drawing, rule or standard requirement; needs rework or repair before acceptance',
  Minor: 'Small deviation, easily corrected; no effect on function or approval',
};
export const STAGE_HINT: Record<Stage, string> = {
  Raised: 'Nonconformity recorded and the item identified',
  Contained: 'Item tagged and held; similar items checked; disposition decided',
  Corrected: 'Rework or repair done; cause analysed and corrective action set',
  Verified: 'Re-inspection or test passed; class / owner accepted where required',
  Closed: 'Corrective action effective; lesson recorded',
  Cancelled: 'Raised in error or duplicate',
};

/** ISO 6520-1 reference numbers for common weld imperfections */
export const WELD_CODES: [string, string][] = [
  ['100', 'Crack'], ['104', 'Crater crack'], ['2011', 'Gas pore'], ['2013', 'Clustered porosity'], ['2017', 'Surface pore'], ['2025', 'End crater pipe'],
  ['301', 'Slag inclusion'], ['401', 'Lack of fusion'], ['4021', 'Incomplete root penetration'], ['5011', 'Undercut, continuous'], ['5012', 'Undercut, intermittent'],
  ['502', 'Excess weld metal'], ['503', 'Excessive convexity'], ['504', 'Excess penetration'], ['505', 'Incorrect weld toe'], ['506', 'Overlap'], ['507', 'Linear misalignment'],
  ['509', 'Sagging'], ['510', 'Burn through'], ['511', 'Incompletely filled groove'], ['512', 'Excessive asymmetry of fillet weld'], ['515', 'Root concavity'], ['517', 'Poor restart'],
  ['5213', 'Insufficient throat thickness'], ['5214', 'Excessive throat thickness'], ['601', 'Stray arc'], ['602', 'Spatter'], ['617', 'Incorrect root gap (fillet)'],
];
export const SUBTYPES: Record<Category, string[]> = {
  Weld: WELD_CODES.map(([c, n]) => `${c} ${n}`),
  'Alignment & fairness': ['Butt misalignment', 'Cruciform misalignment', 'Fairness between frames', 'Fairness with frames', 'Edge gap out of tolerance', 'Distortion after welding'],
  Material: ['Lamination', 'Surface pitting', 'Wrong grade / no certificate', 'Thickness below tolerance', 'Mechanical damage', 'Erroneous hole'],
  Piping: ['Flange face damage', 'Misaligned flange', 'Wall thickness low', 'Hydro test leak', 'Support missing / wrong', 'Spool dimension error', 'Wrong material / schedule'],
  Coating: ['DFT below specification', 'DFT above maximum', 'Holidays / pinholes', 'Surface preparation (Sa / profile)', 'Salt contamination', 'Runs and sags', 'Climate not recorded / outside limits', 'Stripe coat missing'],
  Outfitting: ['Door / hatch weathertightness', 'Ladder / handrail', 'Seat / foundation', 'Insulation', 'Accommodation finish', 'Deck fittings'],
  Electrical: ['Cable gland / penetration', 'Insulation resistance low', 'Earthing / bonding', 'Cable route / segregation', 'Termination', 'Equipment IP rating'],
  Machinery: ['Alignment / chockfast', 'Foundation bolts', 'Vibration', 'Leakage', 'Performance on test', 'Damage in transit / storage'],
  Dimensional: ['Block dimension', 'Main dimension (L, B, D)', 'Deck camber / sheer', 'Opening position', 'Penetration position'],
  Documentation: ['Missing inspection record', 'Drawing not approved', 'Welder not qualified for position', 'WPS not followed', 'Material traceability lost', 'NDT report missing'],
};
export const CAT_SHORT: Record<Category, string> = { Weld: 'Weld', 'Alignment & fairness': 'Alignment', Material: 'Material', Piping: 'Piping', Coating: 'Coating', Outfitting: 'Outfit', Electrical: 'Elec.', Machinery: 'Mach.', Dimensional: 'Dimens.', Documentation: 'Docs' };

export const TIER_NAME: Record<Tier, string> = { 0: 'Double bottom', 1: 'Side & lower hull', 2: 'Main deck & upper hull', 3: 'Superstructure' };

/**
 * Block division for a conventional single-screw hull: engine room aft, cargo or tank length mid,
 * fore body to the collision bulkhead and fore peak. Codes follow a common yard pattern:
 * zone letter + section number + tier suffix (DB, S, D, H for deckhouse).
 */
export function makeBlocks(v: Pick<Vessel, 'frames' | 'erFwd' | 'collision'>, sectionFrames = 16): Block[] {
  const out: Block[] = [];
  const add = (zone: string, from: number, to: number, tiers: Tier[]) => {
    let n = 1;
    for (let a = from; a < to; a += sectionFrames) {
      const b = Math.min(to, a + sectionFrames);
      if (b - a < sectionFrames / 3 && out.length) { for (const x of out.filter((x) => x.fr1 === a && x.code.startsWith(zone))) x.fr1 = b; continue; }
      for (const t of tiers) out.push({ code: `${zone}${String(n).padStart(2, '0')}-${['DB', 'S', 'D', 'H'][t]}`, fr0: a, fr1: b, tier: t });
      n++;
    }
  };
  add('A', 0, v.erFwd, [0, 1, 2]);
  add('M', v.erFwd, v.collision, [0, 1, 2]);
  add('F', v.collision, v.frames, [0, 1, 2]);
  // deckhouse above the engine room
  const dh0 = Math.round(v.erFwd * 0.15), dh1 = Math.round(v.erFwd * 0.95);
  out.push({ code: 'H01-H', fr0: dh0, fr1: Math.round((dh0 + dh1) / 2), tier: 3, name: 'Deckhouse aft' }, { code: 'H02-H', fr0: Math.round((dh0 + dh1) / 2), fr1: dh1, tier: 3, name: 'Deckhouse fwd' });
  return out;
}
export const blockOf = (v: Vessel | undefined, code?: string) => v?.blocks.find((b) => b.code === code);
export function blockLabel(b: Block) { return `${b.code} · Fr ${b.fr0}–${b.fr1} · ${b.name ?? TIER_NAME[b.tier]}`; }
