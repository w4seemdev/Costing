import type Decimal from 'decimal.js';

/** One recipe row of the cost sheet (rows 31-46). Keyed by row, never by name: rows 38 and 39 can share a name. */
export interface RecipeLine {
  row: number;
  faceKg: number | null;
  backKg: number | null;
  pricePerKg: number | null;
}

/** One crew line (rows 52-59): monthly salary and allowance per head. */
export interface LaborLine {
  headcount: number;
  salary: number;
  allowance: number | null;
}

/** One consumable line (rows 63-69), costed per unit of output. */
export type ConsumableLine =
  | { kind: 'perPallet'; price: number; unitsPerPallet: number }
  | { kind: 'qtyTimesPrice'; qty: number; price: number }
  | { kind: 'fixed'; amount: number };

export interface StandardCostInput {
  recipe: readonly RecipeLine[];
  /** Output per mix on the face side; blank or 0 makes the face side cost 0 (Excel IFERROR). */
  faceYield: number | null;
  /** Output per mix on the back side; blank or 0 makes the back side cost 0 (Excel IFERROR). */
  backYield: number | null;
  /** Fraction in [0, 1). */
  wastePct: number;
  labor: readonly LaborLine[];
  daysPerMonth: number;
  productionPerShift: number;
  consumables: readonly ConsumableLine[];
  depreciationPerUnit: number;
  overheadPerUnit: number;
  /** Fraction, for example 0.4 for 40%. */
  markupPct: number;
  options?: StandardCostOptions;
}

/** Corrected-mode toggles. Leaving them out keeps exact Excel parity. */
export interface StandardCostOptions {
  /** Adds overheadPerShift / productionPerShift to overhead: the cost the sheet records but never links. */
  linkOverhead?: { overheadPerShift: number };
  /**
   * Scales raw material cost so the recipe weighs thickness x density per m2, keeping the face/back split
   * implied by the two yields. Every recipe row counts toward the weight. Needs master data the workbook lacks.
   */
  weightYield?: { thicknessMm: number; densityKgM3: number };
}

/** Every value is per unit of output, unrounded. Round only for display. */
export interface StandardCostResult {
  rmCost: Decimal;
  rmWithWaste: Decimal;
  labor: Decimal;
  consumables: Decimal;
  depreciation: Decimal;
  overhead: Decimal;
  totalCost: Decimal;
  price: Decimal;
  margin: Decimal;
}

export interface PricePoint {
  material: string;
  validFrom: string;
  validTo: string | null;
  pricePerKg: number;
}

export interface ActualMaterialLine {
  material: string;
  kg: number;
  comment?: string;
}

export type ScrapUnit = 'plate' | 'm2';

export interface ScrapLine {
  qty: number;
  unit: ScrapUnit | null;
  reason: string;
}

export interface DailyReport {
  id: string;
  date: string;
  status: 'draft' | 'submitted' | 'approved';
  plates: number;
  areaPerPlateM2: number;
  dayTotalPlates: number;
  materials: ActualMaterialLine[];
  scrap: ScrapLine[];
  downtimeMin: number;
  shiftMin: number;
  notes: string;
  declaredAreaM2?: number;
  declaredMaterialKgTotal?: number;
  reverses?: string;
}

export interface ShiftCosts {
  crewPerShift: number;
  overheadPerShift: number;
  packagingPerM2: number;
}

export interface MaterialMapping {
  /** Zero-based index in the recipe array. */
  recipeRow: number;
  materials: readonly string[];
  kind: 'cement' | 'other';
}
