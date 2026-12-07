import { describe, expect, it } from 'vitest';
import { costProduct, type CostedProduct } from '../demo/src/catalog';
import { searchAndSortProducts, type CatalogSort } from '../demo/src/catalogTable';
import { dec } from '../src/engine/money';
import type { StandardCostResult } from '../src/engine/types';
import type { MixProduct } from '../src/import/mixFixture';

const example: MixProduct = {
  sheet: 'sample', code: 'SAMPLE', oracleCode: null, description: 'Invented product', label: 'Sample', group: 'Pavers',
  productionPerShift: 1, recipe: [], faceYield: null, backYield: null, wastePct: 0,
  labor: [], consumables: [], depreciationPerUnit: 0, overheadPerUnit: 0,
  depreciationPerShift: 0, overheadPerShift: 0, markupPct: 0,
  expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
};
const zeroCost = costProduct(example, false);
const byProduct: CatalogSort = { column: 'product', direction: 'asc' };

function entry(catalogIndex: number, label: string, code: string, cost: StandardCostResult | null = zeroCost): CostedProduct {
  return { catalogIndex, product: { ...example, label, code }, cost };
}

describe('searchAndSortProducts', () => {
  it.each([['  pAvEr ', [2]], ['  a-1 ', [4]], ['no match', []]])('finds names and codes for query %j', (query, expected) => {
    const products = [entry(2, 'Smooth Paver', 'B-2'), entry(4, 'Kerb', 'A-1'), entry(0, 'Block', 'C-1')];

    const result = searchAndSortProducts(products, query, byProduct);

    expect(result.map(({ catalogIndex }) => catalogIndex)).toEqual(expected);
  });

  it.each([['  رصف  ', [2]], ['  [A+  ', [1]], ['.*', []]] as const)(
    'matches non-English names and regex punctuation literally for query %j', (query, expected) => {
      const products = [entry(1, 'Sample paver', '[A+1]'), entry(2, 'بلاط رصف', 'A-2')];

      const result = searchAndSortProducts(products, query, byProduct);

      expect(result.map(({ catalogIndex }) => catalogIndex)).toEqual(expected);
    },
  );

  it('sorts product labels first and codes second without changing source names or order', () => {
    const products = [entry(3, 'Paver', 'A-12'), entry(1, 'paver', 'A-3'), entry(0, 'Block', 'B-1', null)];

    const result = searchAndSortProducts(products, '   ', byProduct);

    expect(result.map(({ product }) => [product.label, product.code]))
      .toEqual([['Block', 'B-1'], ['paver', 'A-3'], ['Paver', 'A-12']]);
    expect(products.map(({ catalogIndex }) => catalogIndex)).toEqual([3, 1, 0]);
  });

  it('compares the chosen cost column in Decimal precision', () => {
    const lower = { ...zeroCost, labor: dec(2) };
    const slightlyHigher = { ...zeroCost, labor: dec(2).plus(1e-18) };
    const highest = { ...zeroCost, labor: dec(10) };
    const products = [entry(0, 'A', 'A', slightlyHigher), entry(1, 'B', 'B', lower), entry(2, 'C', 'C', highest)];

    const result = searchAndSortProducts(products, '', { column: 'labor', direction: 'asc' });

    expect(result.map(({ catalogIndex }) => catalogIndex)).toEqual([1, 0, 2]);
  });

  it.each([['asc', [2, 3, 1, 4]], ['desc', [3, 2, 1, 4]]] as const)(
    'keeps products with failed costs last when sorting %s', (direction, expected) => {
      const products = [
        entry(4, 'A', 'A', null), entry(3, 'B', 'B', { ...zeroCost, totalCost: dec(8) }),
        entry(1, 'C', 'C', null), entry(2, 'D', 'D', { ...zeroCost, totalCost: dec(1) }),
      ];

      const result = searchAndSortProducts(products, '', { column: 'totalCost', direction });

      expect(result.map(({ catalogIndex }) => catalogIndex)).toEqual(expected);
    },
  );

  it.each(['asc', 'desc'] as const)('preserves original catalog index order on cost ties when sorting %s', (direction) => {
    const products = [entry(1, 'A', 'A'), entry(0, 'Z', 'Z')];

    const result = searchAndSortProducts(products, '', { column: 'totalCost', direction });

    expect(result.map(({ catalogIndex }) => catalogIndex)).toEqual([0, 1]);
  });
});
