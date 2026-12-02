import { standardCost } from '../../src/engine/standardCost';
import type { StandardCostResult } from '../../src/engine/types';
import { toStandardCostInput, unlinkedOverheadPerShift } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';

export interface CostedProduct {
  catalogIndex: number;
  product: MixProduct;
  cost: StandardCostResult | null;
}

export function costProduct(product: MixProduct, linkedOverhead: boolean): StandardCostResult {
  const input = toStandardCostInput(product);
  return standardCost(linkedOverhead
    ? { ...input, options: { linkOverhead: { overheadPerShift: unlinkedOverheadPerShift(product) } } }
    : input);
}

export function costCatalog(products: readonly MixProduct[], linkedOverhead: boolean): CostedProduct[] {
  return products.map((product, catalogIndex) => {
    try {
      return { catalogIndex, product, cost: costProduct(product, linkedOverhead) };
    } catch {
      return { catalogIndex, product, cost: null };
    }
  });
}
