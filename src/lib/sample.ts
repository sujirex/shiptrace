/**
 * Demonstration data: a fictional yard building three fictional vessels. Every name, hull number and
 * person is invented. Dates are generated relative to today so the demo always shows a live mix of
 * open, overdue and closed NCRs. The generator is seeded, so everyone sees the same records.
 */
import type { Cause, Cause6M, Category, Equipment, NCR, Severity, Source, Stage, Store, Tier, Vessel } from './types';
import { makeBlocks } from './catalog';

const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(s) + n * 86400e3));

export const SAMPLE_VESSELS: Vessel[] = [
  { id: 'v1101', name: 'MV Coral Crest', hull: 'Y-1101', type: '7,500 DWT general cargo', lbp: 108, frames: 168, spacing: 0.65, erFwd: 34, collision: 158, blocks: [], owner: 'Demo Line', classSociety: 'IRS' },
  { id: 'v1102', name: 'OSV Sea Falcon', hull: 'Y-1102', type: '78 m platform supply vessel', lbp: 72, frames: 120, spacing: 0.6, erFwd: 40, collision: 110, blocks: [], owner: 'Demo Offshore', classSociety: 'DNV' },
  { id: 'v1103', name: 'MT Blue Heron', hull: 'Y-1103', type: '12,000 DWT product tanker', lbp: 118, frames: 182, spacing: 0.65, erFwd: 32, collision: 172, blocks: [], owner: 'Demo Tankers', classSociety: 'BV' },
];
for (const v of SAMPLE_VESSELS) v.blocks = makeBlocks(v, v.frames > 150 ? 18 : 14);

const PEOPLE = {
  qa: ['R. Menon (QA inspector)', 'S. Iyer (QA inspector)', 'K. Das (QA engineer)', 'P. Nair (QA engineer)', 'A. Khan (NDT level II)'],
  lead: ['V. Rao (welding foreman)', 'M. Joseph (hull supervisor)', 'D. Patel (pipe supervisor)', 'L. Fernandes (paint supervisor)', 'T. Singh (electrical supervisor)', 'G. Pillai (outfit supervisor)'],
};

interface T {
  cat: Category; sub: string; dept: string; tiers: Tier[]; sev: Severity[]; root: Cause6M; source?: Source;
  loc: string[]; desc: string; measured?: [string, number, number, string, string]; containment: string; correction: string;
  whys: string[]; causes: Cause[]; corrective: string; verification: string; lesson?: string; hours: [number, number]; material: [number, number];
  disposition?: NCR['disposition']; weight: number; pattern?: boolean;
}
const TPL: T[] = [
  { cat: 'Weld', sub: '5011 Undercut, continuous', dept: 'Welding', tiers: [0], sev: ['Major', 'Major', 'Minor'], root: 'Man', weight: 7, pattern: true,
    loc: ['Tank top longitudinal to floor, P', 'Bottom longitudinal to web frame, S', 'Inner bottom butt, CL'], desc: 'Continuous undercut along the fillet weld toe over about {L} mm. Depth measured with a weld gauge.',
    measured: ['Undercut depth', 0.9, 0.5, 'mm', 'IACS Rec. 47 Table 8.5, strength member'], containment: 'Joint tagged; all welds by the same welder in the block checked by VT.', correction: 'Toe ground smooth and re-welded with a 2.5 mm electrode; VT and MPI after repair.',
    whys: ['Undercut along the toe', 'Travel speed and current too high in the vertical-up pass', 'Welder used flat-position parameters', 'WPS card not at the workstation', 'Block was moved to a new bay without the WPS board'],
    causes: [{ cat: 'Man', text: 'Parameters not adjusted for position' }, { cat: 'Method', text: 'WPS not displayed at the new bay' }, { cat: 'Measurement', text: 'No in-process check of current and voltage' }],
    corrective: 'WPS boards moved with the block; foreman checks parameters at the start of each shift; welder briefed.', verification: 'Re-inspected by VT and MPI, no relevant indications.', lesson: 'Double-bottom fillet welds in position 3F need a lower current band; keep the WPS board with the block, not the bay.', hours: [6, 18], material: [800, 3000] },
  { cat: 'Coating', sub: 'DFT below specification', dept: 'Painting', tiers: [0, 1], sev: ['Major'], root: 'Method', weight: 6, pattern: true,
    loc: ['No. 2 water ballast tank, P', 'Fore peak tank', 'Double-bottom ballast tank No. 3, S', 'Side ballast tank No. 4, P'], desc: 'Dry film thickness below the specified nominal on edges and behind stiffeners. {N} of {M} readings under 90 % of NDFT.',
    measured: ['DFT lowest reading', 262, 288, 'µm', 'IMO PSPC MSC.215(82) 90/10 rule, NDFT 320 µm'], containment: 'Tank closed to further work; full DFT survey ordered.', correction: 'Additional stripe coat and full coat applied to the low areas after sweep and cleaning.',
    whys: ['Low DFT on edges and behind stiffeners', 'Stripe coat missed on second pass', 'Applicator could not reach behind the flat bar from the staging', 'Staging plan did not cover the back of stiffeners', 'Staging was designed for blasting, not for painting'],
    causes: [{ cat: 'Method', text: 'Stripe coat sequence not followed' }, { cat: 'Environment', text: 'Poor access behind stiffeners' }, { cat: 'Measurement', text: 'WFT not checked during application' }],
    corrective: 'Separate painting access check before each coat; WFT readings recorded every 10 m²; stripe coats signed off by the inspector before the full coat.', verification: 'DFT survey passed the 90/10 rule, all readings above 288 µm.', lesson: 'In ballast tanks, inspect and sign off stripe coats before the full coat; most low DFT sits on edges and behind stiffeners.', hours: [20, 60], material: [15000, 60000] },
  { cat: 'Piping', sub: 'Flange face damage', dept: 'Pipe shop', tiers: [1], sev: ['Major', 'Critical'], root: 'Method', weight: 4, pattern: true,
    loc: ['Engine room, fuel oil transfer line', 'Engine room, sea water cooling main', 'Pump room, cargo stripping line'], desc: 'Raised-face flange gasket surface scored during spool erection; radial scratches across the sealing face.',
    containment: 'Spool removed and quarantined; other spools in the same lot checked.', correction: 'Flange face re-machined to the specified finish; one flange replaced.',
    whys: ['Scratches across the sealing face', 'Spool dragged on the deck during erection', 'No protective cap fitted', 'Caps removed at the pipe shop for the hydro test and not refitted', 'No step in the procedure to refit caps'],
    causes: [{ cat: 'Method', text: 'Caps not refitted after hydro test' }, { cat: 'Man', text: 'Spools handled without lifting gear' }],
    corrective: 'Pipe shop procedure revised: caps refitted and recorded after test; spools issued only with caps.', verification: 'Visual check and tightness test on re-assembly, no leak.', lesson: 'Protect flange faces from the pipe shop to final bolting; caps off only for fit-up.', hours: [8, 24], material: [5000, 40000] },
  { cat: 'Alignment & fairness', sub: 'Butt misalignment', dept: 'Hull erection', tiers: [1, 2], sev: ['Major'], root: 'Measurement', weight: 4, pattern: true,
    loc: ['Erection butt, side shell, P', 'Erection butt, main deck', 'Erection seam, sheer strake, S'], desc: 'Plate misalignment at the erection joint exceeds the standard range.',
    measured: ['Misalignment', 3.6, 2.4, 'mm', 'IACS Rec. 47 Table 7.1, a ≤ 0.15 t (t = 16 mm), strength member'], containment: 'Welding stopped on the joint.', correction: 'Joint released and re-aligned with strongbacks before welding.',
    whys: ['Plates out of line at the erection butt', 'Block edges out of tolerance', 'Block was not measured after fairing', 'Dimension check is done only before fairing', 'Check sheet has no post-fairing step'],
    causes: [{ cat: 'Measurement', text: 'No dimension check after fairing' }, { cat: 'Method', text: 'Block shrinkage allowance not applied' }],
    corrective: 'Dimensional check added after fairing; erection butts measured with a template before tack welding.', verification: 'Misalignment re-measured 1.0 mm; joint welded and UT tested.', lesson: 'Measure block edges after fairing, not just before; heat fairing moves the edges.', hours: [10, 30], material: [0, 2000] },
  { cat: 'Weld', sub: '401 Lack of fusion', dept: 'Welding', tiers: [1, 2], sev: ['Critical'], root: 'Man', weight: 1, source: 'Internal QA',
    loc: ['Shell butt, bilge strake', 'Deck butt, hatch coaming corner'], desc: 'UT shows lack of side-wall fusion over {L} mm.', containment: 'Area marked; adjacent welds by the same welder scanned.',
    correction: 'Defect gouged out, re-welded and re-examined by UT.', whys: ['Lack of fusion on the side wall', 'Electrode angle too steep', 'Narrow groove after misfit', 'Root gap below the WPS range'], causes: [{ cat: 'Man', text: 'Electrode angle' }, { cat: 'Method', text: 'Groove narrower than WPS' }],
    corrective: 'Fit-up gap checked by the QA inspector before welding thick butts.', verification: 'UT re-examination, no recordable indications.', hours: [8, 20], material: [500, 2000] },
  { cat: 'Weld', sub: '2017 Surface pore', dept: 'Welding', tiers: [1, 2, 3], sev: ['Minor', 'Major'], root: 'Environment', weight: 1,
    loc: ['Deckhouse front, 2nd deck', 'Main deck, hatch coaming', 'Side shell, above waterline'], desc: 'Cluster of surface pores in the cap pass.', containment: 'Weld marked.',
    correction: 'Pores ground out and re-welded.', whys: ['Surface porosity in the cap pass', 'Shielding gas blown away', 'Wind on the open deck', 'No wind screen'], causes: [{ cat: 'Environment', text: 'Wind on open deck' }, { cat: 'Material', text: 'Damp flux-cored wire' }],
    corrective: 'Wind screens used for FCAW on open decks; wire stored in the heated store.', verification: 'VT and MPI clear.', hours: [2, 8], material: [200, 1000] },
  { cat: 'Material', sub: 'Lamination', dept: 'Stores & purchase', tiers: [0, 1, 2], sev: ['Major'], root: 'Material', weight: 1, source: 'Receiving inspection',
    loc: ['Plate from heat lot H-{N}', 'Bilge plate, P'], desc: 'Lamination found at the cut edge of a 20 mm plate.', containment: 'Plate and the rest of the heat lot quarantined.',
    correction: 'Plate rejected and returned; replacement plate with certificate issued.', disposition: 'Return to supplier', whys: ['Lamination at cut edge', 'Mill defect', 'No UT at receipt for plates over 15 mm'], causes: [{ cat: 'Material', text: 'Mill defect' }, { cat: 'Measurement', text: 'No receipt UT for thick plates' }],
    corrective: 'Edge inspection added at cutting; supplier informed.', verification: 'Replacement plate UT checked.', hours: [2, 6], material: [0, 0] },
  { cat: 'Electrical', sub: 'Insulation resistance low', dept: 'Electrical', tiers: [1, 2, 3], sev: ['Major'], root: 'Environment', weight: 1, source: 'Sea / dock trial',
    loc: ['Steering gear room, motor feeder', 'Engine room, sea water pump feeder', 'Bridge, navigation light panel'], desc: 'Insulation resistance of the feeder below the acceptance value.',
    measured: ['Insulation resistance', 0.4, 1, 'MΩ', 'Class rules, minimum 1 MΩ for new installation'], containment: 'Circuit isolated and tagged.', correction: 'Moisture removed from the junction box; gland re-made; IR re-tested.',
    whys: ['Low IR', 'Water in junction box', 'Gland not tightened', 'Box fitted before compartment was weathertight'], causes: [{ cat: 'Environment', text: 'Water ingress before weathertight' }, { cat: 'Man', text: 'Gland not tightened' }],
    corrective: 'Junction boxes in open compartments stay sealed until the space is weathertight.', verification: 'IR 200 MΩ at 500 V.', hours: [3, 10], material: [500, 3000] },
  { cat: 'Coating', sub: 'Surface preparation (Sa / profile)', dept: 'Painting', tiers: [0, 1, 2], sev: ['Major'], root: 'Measurement', weight: 1,
    loc: ['Cargo hold No. 2', 'Cargo tank No. 3, S', 'Engine room tank top'], desc: 'Blast cleanliness below Sa 2½ in corners; profile not recorded.', containment: 'Painting stopped.',
    correction: 'Re-blasted and re-inspected before priming.', whys: ['Corners below Sa 2½', 'Blaster could not see into corners', 'Lighting poor', 'Temporary lights removed for blasting'], causes: [{ cat: 'Environment', text: 'Poor lighting' }, { cat: 'Measurement', text: 'Profile not measured' }],
    corrective: 'Blast lighting standard set; inspector records profile with replica tape.', verification: 'Sa 2½ confirmed, profile 60–80 µm.', hours: [10, 30], material: [5000, 15000] },
  { cat: 'Outfitting', sub: 'Door / hatch weathertightness', dept: 'Outfitting', tiers: [2, 3], sev: ['Major', 'Minor'], root: 'Method', weight: 1, source: 'Class survey',
    loc: ['Deckhouse door, main deck, S', 'Engine room casing door', 'Fore castle hatch'], desc: 'Hose test leak at the door gasket, top corner.', containment: 'Door marked for repeat test.',
    correction: 'Gasket replaced and dogs adjusted; hose test repeated.', whys: ['Leak at gasket', 'Knife edge not in contact', 'Frame distorted by welding nearby'], causes: [{ cat: 'Method', text: 'Door fitted before nearby welding finished' }],
    corrective: 'Doors fitted after hot work in the area is complete.', verification: 'Hose test passed in presence of class surveyor.', hours: [4, 12], material: [2000, 8000] },
  { cat: 'Machinery', sub: 'Alignment / chockfast', dept: 'Machinery', tiers: [0], sev: ['Critical', 'Major'], root: 'Measurement', weight: 1,
    loc: ['Main engine seating', 'Shaft line, intermediate bearing'], desc: 'Sag and gap readings outside the alignment calculation.', containment: 'Chocking stopped.',
    correction: 'Engine re-aligned per the alignment calculation; readings re-taken in the morning.', whys: ['Readings out of range', 'Taken in afternoon heat', 'Hull deflection with temperature'], causes: [{ cat: 'Environment', text: 'Thermal deflection' }, { cat: 'Method', text: 'No time-of-day rule' }],
    corrective: 'Alignment readings taken only early morning with temperature recorded.', verification: 'Readings within tolerance, approved by class.', hours: [16, 40], material: [0, 10000] },
  { cat: 'Documentation', sub: 'Welder not qualified for position', dept: 'Welding', tiers: [0, 1, 2], sev: ['Major'], root: 'Method', weight: 1,
    loc: ['Bottom shell butt', 'Side shell butt'], desc: 'Overhead weld done by a welder qualified only for flat and vertical.', containment: 'Weld identified; extra NDT ordered.',
    correction: 'Weld examined by RT; accepted.', disposition: 'Use as is (concession)', whys: ['Unqualified welder on overhead joint', 'Supervisor assigned by availability', 'Qualification list not at the workface'], causes: [{ cat: 'Method', text: 'No qualification check at assignment' }],
    corrective: 'Welder ID cards show positions; supervisor checks before assignment.', verification: 'RT accepted; class concession recorded.', hours: [2, 4], material: [0, 0] },
  { cat: 'Dimensional', sub: 'Penetration position', dept: 'Design office', tiers: [1, 2], sev: ['Minor'], root: 'Method', weight: 1,
    loc: ['Bulkhead Fr {F}, pipe penetration', 'Deck, cable penetration'], desc: 'Penetration cut {L} mm from the drawing position; clashes with a stiffener.', containment: 'Hole marked; no further cutting.',
    correction: 'Hole closed with an insert plate and re-cut at the correct position.', whys: ['Wrong position', 'Old drawing revision used', 'Revision not issued to the shop'], causes: [{ cat: 'Method', text: 'Drawing control' }],
    corrective: 'Drawing issue log checked by the foreman before marking.', verification: 'Insert plate weld UT tested.', hours: [4, 10], material: [500, 2000] },
];

const SEED_NOTE = 'demo-v2';
export function sampleStore(today = new Date()): Store {
  const r = rng(1101), pick = <X>(a: X[]) => a[Math.floor(r() * a.length)], between = (a: number, b: number) => a + r() * (b - a);
  const T0 = iso(today), wsum = TPL.reduce((s, t) => s + t.weight, 0);
  const choose = () => { let x = r() * wsum; for (const t of TPL) { x -= t.weight; if (x <= 0) return t; } return TPL[0]; };
  const ncrs: NCR[] = [];
  const N = 70;
  for (let i = 0; i < N; i++) {
    const age = Math.round(540 * Math.pow(1 - i / N, 1.15) + between(-6, 6));   // days ago, newest last
    const raised = addDays(T0, -Math.max(1, age));
    const t = choose(), v = pick(SAMPLE_VESSELS);
    const blocks = v.blocks.filter((b) => t.tiers.includes(b.tier)), b = blocks.length ? pick(blocks) : v.blocks[0];
    const sev = pick(t.sev), target = addDays(raised, sev === 'Critical' ? 5 : sev === 'Major' ? 14 : 21);
    const fill = (s: string) => s.replace('{L}', String(Math.round(between(80, 600) / 10) * 10)).replace('{N}', String(Math.round(between(6, 18)))).replace('{M}', String(Math.round(between(60, 120)))).replace('{F}', String(Math.round(between(b.fr0, b.fr1))));
    // the older the NCR, the more likely it is closed; late closures make overdue history
    const pClosed = age > 70 ? 1 : age > 40 ? 0.8 : age > 20 ? 0.6 : age > 8 ? 0.3 : 0.05;
    const closed = r() < pClosed;
    const lag = sev === 'Critical' ? between(2, 12) : sev === 'Major' ? between(5, 30) : between(5, 35);
    let stage: Stage = 'Raised';
    if (closed) stage = 'Closed';
    else { const x = r(); stage = age < 3 ? 'Raised' : x < 0.3 ? 'Raised' : x < 0.6 ? 'Contained' : x < 0.85 ? 'Corrected' : 'Verified'; }
    const closedDate = closed ? addDays(raised, Math.min(age - 1, Math.round(lag))) : undefined;
    const idx = STAGES_ORDER.indexOf(stage);
    const yr = raised.slice(0, 4);
    const m = t.measured;
    const isMin = m ? m[1] < m[2] : false;
    const measured = m ? { param: m[0], value: +(m[1] * (isMin ? between(0.9, 1.02) : between(0.95, 1.25))).toFixed(m[1] < 5 ? 1 : 0), limit: m[2], unit: m[3], ref: m[4], min: isMin || undefined } : undefined;
    const hist = [{ t: raised, text: 'NCR raised', by: pick(PEOPLE.qa) }];
    if (idx >= 1) hist.push({ t: addDays(raised, 1), text: `Contained; disposition: ${t.disposition ?? 'Repair'}`, by: pick(PEOPLE.qa) });
    if (idx >= 2) hist.push({ t: addDays(raised, Math.max(2, Math.round(lag * 0.6))), text: 'Correction done; corrective action set', by: pick(PEOPLE.lead) });
    if (idx >= 3) hist.push({ t: addDays(raised, Math.max(3, Math.round(lag * 0.9))), text: 'Verified', by: pick(PEOPLE.qa) });
    if (closed) hist.push({ t: closedDate!, text: 'Closed', by: 'QA manager' });
    const ncr: NCR = {
      id: '', vessel: v.id, block: b.code, fr0: b.fr0 + Math.floor(r() * 3), fr1: Math.min(b.fr1, b.fr0 + 3 + Math.floor(r() * 6)),
      location: fill(pick(t.loc)), drawing: `${v.hull}-${t.cat.slice(0, 3).toUpperCase()}-${String(Math.floor(between(100, 999)))} Rev.${Math.floor(between(0, 4))}`,
      category: t.cat, subtype: t.sub, severity: sev, source: t.source ?? (r() < 0.1 ? 'Class survey' : r() < 0.05 ? 'Owner inspection' : 'Internal QA'),
      description: fill(t.desc), measured, raisedBy: pick(PEOPLE.qa), raisedDate: raised, targetDate: target,
      department: t.dept, assignedTo: PEOPLE.lead.find((p) => p.includes(({ Welding: 'welding', 'Hull erection': 'hull', 'Pipe shop': 'pipe', Painting: 'paint', Electrical: 'electrical', Outfitting: 'outfit' } as Record<string, string>)[t.dept] ?? '#')) ?? pick(PEOPLE.lead), classSociety: v.classSociety, classRef: r() < 0.4 ? `${v.classSociety}/${v.hull}/${yr}/${String(Math.floor(between(10, 400))).padStart(3, '0')}` : undefined,
      classHold: sev === 'Critical' && !closed,
      containment: idx >= 1 ? t.containment : undefined, disposition: idx >= 1 ? t.disposition ?? (r() < 0.7 ? 'Repair' : 'Rework') : 'Pending',
      correction: idx >= 2 ? t.correction : undefined, rootCat: idx >= 2 ? t.root : undefined, whys: idx >= 2 ? t.whys : undefined, causes: idx >= 2 ? t.causes : undefined,
      corrective: idx >= 2 ? t.corrective : undefined, verification: idx >= 3 ? t.verification : undefined, verifiedBy: idx >= 3 ? pick(PEOPLE.qa) : undefined, verifiedDate: idx >= 3 ? hist[hist.length - (closed ? 2 : 1)].t : undefined,
      closedDate, stage, lesson: closed && t.lesson && r() < 0.7 ? t.lesson : undefined,
      cost: { hours: Math.round(between(...t.hours)), rate: 650, material: Math.round(between(...t.material) / 100) * 100, other: 0 },
      history: hist,
    };
    ncrs.push(ncr);
  }
  ncrs.sort((a, b) => a.raisedDate.localeCompare(b.raisedDate));
  const seq: Record<string, number> = {};
  for (const n of ncrs) { const y = n.raisedDate.slice(0, 4); seq[y] = (seq[y] ?? 0) + 1; n.id = `NCR-${y}-${String(seq[y]).padStart(4, '0')}`; }
  ncrs.reverse();

  const eq = (id: string, area: string, tag: string, name: string, system: string, criticality: Equipment['criticality'], inService: number, interval: number, last: number, f: [number, string, number, number][], notes?: string): Equipment =>
    ({ id, area, tag, name, system, criticality, inService: addDays(T0, -inService), intervalDays: interval, lastService: addDays(T0, -last), failures: f.map(([d, text, downtime, cost]) => ({ date: addDays(T0, -d), text, downtime, cost })), notes });
  const equipment: Equipment[] = [
    eq('E01', 'Building berth 1', 'GC-01', 'Goliath crane 300 t', 'Lifting', 5, 2900, 90, 70, [[400, 'Hoist brake lining worn; slipped under test load', 30, 180000], [120, 'Long-travel drive VFD fault', 12, 65000]], 'Statutory load test due with the next annual survey.'),
    eq('E02', 'Panel line', 'SAW-03', 'Submerged arc welding tractor', 'Welding', 3, 1800, 120, 150, [[300, 'Wire feed motor brushes worn', 6, 9000], [200, 'Flux recovery hose blocked', 2, 1500], [60, 'Contact tip holder overheated', 4, 6000]], 'Service overdue; three failures in a year.'),
    eq('E03', 'Paint shop', 'DH-02', 'Desiccant dehumidifier 6,000 m³/h', 'Climate control', 4, 1500, 90, 40, [[260, 'Rotor drive belt broke; tank humidity went above 85 %', 20, 22000]], 'Keeps steel temperature 3 °C above dew point in ballast tanks during painting.'),
    eq('E04', 'Blasting hall', 'AC-01', 'Screw compressor 25 m³/min', 'Blasting', 4, 2200, 180, 120, [[500, 'Oil carry-over into blast air', 16, 48000], [90, 'Air-end temperature trip', 8, 15000]]),
    eq('E05', 'Quay', 'MC-02', 'Mobile crane 80 t', 'Lifting', 4, 1200, 90, 20, []),
    eq('E06', 'QA laboratory', 'UT-04', 'UT flaw detector', 'Inspection', 3, 900, 365, 340, [[150, 'Probe cable intermittent', 1, 4000]], 'Calibration due within the month.'),
    eq('E07', 'Pipe shop', 'HT-01', 'Hydrostatic test pump 400 bar', 'Testing', 3, 1600, 180, 200, [[350, 'Relief valve set point drifted', 3, 3500], [40, 'Gauge out of calibration found at check', 2, 2500]]),
    eq('E08', 'Hull shop', 'PC-01', 'CNC plasma cutting machine', 'Cutting', 4, 2600, 60, 25, [[420, 'Torch height control fault', 10, 28000], [210, 'Gantry encoder failure', 14, 52000], [30, 'Consumable leak in torch', 2, 3000]]),
  ];
  return { v: 2, ncrs, vessels: SAMPLE_VESSELS, equipment, settings: { yard: 'Demo Shipyard', currency: 'INR', prefix: 'NCR', rate: 650 }, seeded: SEED_NOTE };
}
const STAGES_ORDER: Stage[] = ['Raised', 'Contained', 'Corrected', 'Verified', 'Closed'];
