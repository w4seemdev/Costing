import type { DailyReport, MaterialMapping, PricePoint, ShiftCosts } from '../../../src/engine/types';
import type { MixProduct } from '../../../src/import/mixFixture';

export const reportProduct: MixProduct = {
  sheet: 'demo-paver',
  code: 'DEMO-A',
  oracleCode: null,
  description: 'Two-layer paving tile',
  label: 'Paving Tile',
  group: 'Pavers',
  productionPerShift: 100,
  recipe: [
    { row: 31, name: 'Cement', faceKg: 40, backKg: 30, pricePerKg: 0.4 },
    { row: 32, name: 'Aggregate', faceKg: 60, backKg: 40, pricePerKg: 0.12 },
  ],
  faceYield: 5,
  backYield: 5,
  wastePct: 0.05,
  labor: [{ row: 52, role: 'Production crew', headcount: 2, salary: 1500, allowance: null }],
  consumables: [{ row: 63, name: 'Packaging', kind: 'fixed', amount: 1 }],
  depreciationPerUnit: 0.3,
  overheadPerUnit: 1.2,
  depreciationPerShift: 30,
  overheadPerShift: 120,
  markupPct: 0.2,
  expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
};

export const sampleProducts: readonly MixProduct[] = [
  reportProduct,
  {
    ...reportProduct,
    sheet: 'demo-kerb',
    code: 'DEMO-B',
    description: 'Single-layer curb',
    label: 'Curb',
    group: 'Curbs',
    productionPerShift: 80,
    recipe: [
      { row: 31, name: 'Cement', faceKg: null, backKg: 60, pricePerKg: 0.4 },
      { row: 32, name: 'Aggregate', faceKg: null, backKg: 100, pricePerKg: 0.12 },
    ],
    faceYield: null,
    backYield: 4,
  },
  {
    ...reportProduct,
    sheet: 'demo-block',
    code: 'DEMO-C',
    description: 'Single-layer concrete block',
    label: 'Concrete Block',
    group: 'Blocks',
    productionPerShift: 120,
    recipe: [
      { row: 31, name: 'Cement', faceKg: null, backKg: 55, pricePerKg: 0.4 },
      { row: 32, name: 'Aggregate', faceKg: null, backKg: 120, pricePerKg: 0.12 },
    ],
    faceYield: null,
    backYield: 6,
  },
];

export const samplePrices: readonly PricePoint[] = [
  { material: 'Cement', validFrom: '2026-01-01', validTo: '2026-06-30', pricePerKg: 0.4 },
  { material: 'Cement', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.43 },
  { material: 'Aggregate', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.12 },
];

export const sampleMappings: readonly MaterialMapping[] = [
  { recipeRow: 0, materials: ['Cement'], kind: 'cement' },
  { recipeRow: 1, materials: ['Aggregate'], kind: 'other' },
];

export const sampleCosts: ShiftCosts = { crewPerShift: 120, overheadPerShift: 180, packagingPerM2: 1.1 };

export const sampleReport: DailyReport = {
  id: 'DEMO-01',
  date: '2026-08-10',
  status: 'draft',
  plates: 40,
  areaPerPlateM2: 0.5,
  dayTotalPlates: 120,
  materials: [
    { material: 'Cement', kg: 280, comment: 'Higher usage during startup' },
    { material: 'Aggregate', kg: 385 },
  ],
  scrap: [{ qty: 4, unit: 'plate', reason: 'Cracked during handling' }],
  downtimeMin: 20,
  shiftMin: 480,
  notes: '',
  declaredAreaM2: 20,
  declaredMaterialKgTotal: 665,
};
