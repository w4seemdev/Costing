import type { StandardCostResult } from '../../src/engine/types';
import type { CostedProduct } from './catalog';

export type CatalogColumn = 'product' | keyof StandardCostResult;

export interface CatalogSort {
  column: CatalogColumn;
  direction: 'asc' | 'desc';
}

const productOrder = new Intl.Collator('en-US', { numeric: true, sensitivity: 'base' });

function compareProducts(left: CostedProduct, right: CostedProduct, { column, direction }: CatalogSort): number {
  const byIndex = left.catalogIndex - right.catalogIndex;
  const multiplier = direction === 'asc' ? 1 : -1;
  if (column === 'product') {
    const byLabel = productOrder.compare(left.product.label, right.product.label);
    const byCode = productOrder.compare(left.product.code, right.product.code);
    return (byLabel || byCode) * multiplier || byIndex;
  }
  if (left.cost === null || right.cost === null) {
    return Number(left.cost === null) - Number(right.cost === null) || byIndex;
  }
  return left.cost[column].comparedTo(right.cost[column]) * multiplier || byIndex;
}

export function searchAndSortProducts(
  products: readonly CostedProduct[],
  query: string,
  sort: CatalogSort,
): CostedProduct[] {
  const search = query.trim().toLocaleLowerCase('en-US');
  return products.filter(({ product }) => product.label.toLocaleLowerCase('en-US').includes(search)
    || product.code.toLocaleLowerCase('en-US').includes(search))
    .sort((left, right) => compareProducts(left, right, sort));
}
