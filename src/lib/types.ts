/** ShipTrace data model. Everything lives in the browser (localStorage + IndexedDB for photos). */

export type Severity = 'Critical' | 'Major' | 'Minor';
/** where the NCR is in its life: ISO 9001:2015 8.7 (control of nonconforming outputs) and 10.2 (corrective action) */
export type Stage = 'Raised' | 'Contained' | 'Corrected' | 'Verified' | 'Closed' | 'Cancelled';
export type Disposition = 'Pending' | 'Rework' | 'Repair' | 'Use as is (concession)' | 'Reject / scrap' | 'Return to supplier';
export type Category = 'Weld' | 'Alignment & fairness' | 'Material' | 'Piping' | 'Coating' | 'Outfitting' | 'Electrical' | 'Machinery' | 'Dimensional' | 'Documentation';
/** Ishikawa 6M */
export type Cause6M = 'Man' | 'Machine' | 'Method' | 'Material' | 'Measurement' | 'Environment';
export type Source = 'Internal QA' | 'Class survey' | 'Owner inspection' | 'Receiving inspection' | 'Sea / dock trial' | 'Sub-contractor';
export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';
/** vertical position in the hull, used by the hull map */
export type Tier = 0 | 1 | 2 | 3; // 0 double bottom · 1 side & lower hull · 2 main deck & upper hull · 3 superstructure

export interface Block { code: string; fr0: number; fr1: number; tier: Tier; name?: string }
export interface Vessel {
  id: string; name: string; hull: string; type: string; lbp: number; frames: number; spacing: number;
  /** frame of the engine-room forward bulkhead and collision bulkhead, for the profile drawing */
  erFwd: number; collision: number; blocks: Block[]; owner?: string; classSociety?: string; delivered?: boolean;
}

export interface Measured { param: string; value: number; limit: number; unit: string; ref?: string; /** true when the limit is a minimum (DFT, insulation resistance) */ min?: boolean }
export interface HistoryItem { t: string; text: string; by?: string }
export interface Cause { cat: Cause6M; text: string }

export interface NCR {
  id: string;                 // NCR-YYYY-NNNN
  vessel: string;             // Vessel.id
  block?: string;             // Block.code
  fr0?: number; fr1?: number;
  location: string;           // compartment / deck / side, free text
  drawing?: string;
  category: Category; subtype?: string;   // e.g. ISO 6520-1 code for welds
  severity: Severity; source: Source;
  description: string;
  measured?: Measured;
  raisedBy: string; raisedDate: string; targetDate: string;
  department: string; assignedTo?: string;
  classSociety?: string; classRef?: string; classHold?: boolean;
  containment?: string;
  disposition: Disposition;
  correction?: string;        // immediate fix of this defect
  rootCat?: Cause6M; whys?: string[]; causes?: Cause[];
  corrective?: string;        // action on the cause, so it does not recur
  verification?: string; verifiedBy?: string; verifiedDate?: string;
  closedDate?: string; stage: Stage;
  lesson?: string;
  cost?: { hours: number; rate: number; material: number; other: number };
  history: HistoryItem[];
  photos?: string[];          // IndexedDB keys
}

export interface Failure { date: string; text: string; downtime: number; cost: number }
export interface Equipment {
  id: string; area: string; tag: string; name: string; system: string;
  criticality: 1 | 2 | 3 | 4 | 5;   // consequence of failure, 5 = loss of propulsion / safety system
  inService: string; lastService: string; intervalDays: number; failures: Failure[]; notes?: string;
}

export interface Settings { yard: string; currency: Currency; prefix: string; rate: number }
export interface Store { v: 2; ncrs: NCR[]; vessels: Vessel[]; equipment: Equipment[]; settings: Settings; seeded?: string }
