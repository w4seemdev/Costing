import type { StandardCostResult } from '../../src/engine/types';

export const costBreakdown = [
  ['rmCost', 'Raw materials'],
  ['rmWithWaste', 'Materials with waste'],
  ['labor', 'Labor'],
  ['consumables', 'Consumables'],
  ['depreciation', 'Depreciation'],
  ['overhead', 'Overhead'],
  ['totalCost', 'Total cost'],
  ['price', 'Suggested price'],
  ['margin', 'Margin'],
] as const satisfies readonly (readonly [keyof StandardCostResult, string])[];
