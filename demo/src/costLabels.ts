import type { StandardCostResult } from '../../src/engine/types';
import type { GlossaryKey } from './content/glossary';

export const costBreakdown = [
  ['rmCost', 'Raw materials'],
  ['rmWithWaste', 'Materials with waste'],
  ['labor', 'Labor'],
  ['consumables', 'Consumables'],
  ['depreciation', 'Depreciation'],
  ['overhead', 'Overhead'],
  ['totalCost', 'Standard cost'],
  ['price', 'Suggested price'],
  ['margin', 'Margin'],
] as const satisfies readonly (readonly [keyof StandardCostResult, string])[];

export const costTerms = {
  rmCost: 'rawMaterials',
  rmWithWaste: 'materialsWithWaste',
  labor: 'labor',
  consumables: 'consumables',
  depreciation: 'depreciation',
  overhead: 'overhead',
  totalCost: 'standardCost',
  price: 'suggestedPrice',
  margin: 'margin',
} satisfies Record<(typeof costBreakdown)[number][0], GlossaryKey>;
