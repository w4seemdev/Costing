import { standardCost } from '../../src/engine/standardCost';
import type { StandardCostResult } from '../../src/engine/types';
import { toStandardCostInput, unlinkedOverheadPerShift } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';

export function costProduct(product: MixProduct, linkedOverhead: boolean): StandardCostResult {
  const input = toStandardCostInput(product);
  return standardCost(linkedOverhead
    ? { ...input, options: { linkOverhead: { overheadPerShift: unlinkedOverheadPerShift(product) } } }
    : input);
}
