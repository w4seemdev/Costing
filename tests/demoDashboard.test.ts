import { describe, expect, it } from 'vitest';
import { costCatalog, costProduct } from '../demo/src/catalog';
import { costComposition, dashboardModel } from '../demo/src/dashboardModel';
import type { MixProduct } from '../src/import/mixFixture';

function product(code: string, pricePerKg: number, changes: Partial<MixProduct> = {}): MixProduct {
  return {
    sheet: code, code, oracleCode: null, description: 'Invented paving product', label: 'Sample paver', group: 'Pavers',
    productionPerShift: 1,
    recipe: [{ row: 31, name: 'Sample aggregate', faceKg: 1, backKg: null, pricePerKg }],
    faceYield: 1, backYield: null, wastePct: 0,
    labor: [], consumables: [], depreciationPerUnit: 0, overheadPerUnit: 0,
    depreciationPerShift: 3, overheadPerShift: 7, markupPct: 0.2,
    expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
    ...changes,
  };
}

describe('costCatalog', () => {
  it('preserves catalog indexes and computes valid products alongside an invalid product', () => {
    const products = [product('A', 4), product('B', 4, { productionPerShift: 0 }), product('C', 3)];

    const catalog = costCatalog(products, false);

    expect(catalog.map(({ catalogIndex, product, cost }) => [catalogIndex, product.code, cost?.totalCost.toNumber() ?? null]))
      .toEqual([[0, 'A', 4], [1, 'B', null], [2, 'C', 3]]);
  });

  it('applies linked overhead to the catalog when enabled', () => {
    const catalog = costCatalog([product('A', 4)], true);

    expect(catalog[0]?.cost?.totalCost.toNumber()).toBe(14);
  });
});

describe('dashboardModel', () => {
  it('computes statistics only from valid costs and omits the middle of three ranked products', () => {
    const catalog = costCatalog([
      product('A', 10), product('B', 5), product('C', 3), product('D', 1, { productionPerShift: 0 }),
    ], false);

    const model = dashboardModel(catalog);

    expect(model.costedCount).toBe(3);
    expect(model.average?.toNumber()).toBe(6);
    expect(model.minimum?.toNumber()).toBe(3);
    expect(model.maximum?.toNumber()).toBe(10);
    expect(model.highest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[0, 100]]);
    expect(model.lowest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[2, 30]]);
  });

  it('limits each ranking to three disjoint products and orders ties by catalog index', () => {
    const costs = [6, 2, 6, 4, 1, 3, 9, 6];
    const catalog = costCatalog(costs.map((cost, i) => product(`Sample-${i}`, cost)), false);

    const model = dashboardModel(catalog);

    expect(model.highest.map(({ catalogIndex }) => catalogIndex)).toEqual([6, 0, 2]);
    expect(model.lowest.map(({ catalogIndex }) => catalogIndex)).toEqual([4, 1, 5]);
  });

  it('omits the middle products for an even catalog larger than two', () => {
    const model = dashboardModel(costCatalog([1, 2, 3, 4].map((cost) => product(String(cost), cost)), false));

    expect(model.lowest.map(({ catalogIndex }) => catalogIndex)).toEqual([0]);
    expect(model.highest.map(({ catalogIndex }) => catalogIndex)).toEqual([3]);
  });

  it('keeps statistics unavailable when there are no valid costs', () => {
    const catalog = costCatalog([product('A', 1, { productionPerShift: 0 })], false);

    expect(dashboardModel(catalog)).toEqual({
      average: null, minimum: null, maximum: null, costedCount: 0, highest: [], lowest: [], segments: [],
    });
  });

  it('ranks a single valid product only once', () => {
    const model = dashboardModel(costCatalog([product('A', 2)], false));

    expect(model.highest.map(({ catalogIndex }) => catalogIndex)).toEqual([0]);
    expect(model.lowest).toEqual([]);
  });

  it('keeps zero cost bars finite when two products are tied at zero', () => {
    const model = dashboardModel(costCatalog([product('A', 0), product('B', 0)], false));

    expect(model.highest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[1, 0]]);
    expect(model.lowest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[0, 0]]);
    expect(model.segments.map(({ widthPct }) => widthPct)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('costComposition', () => {
  it('averages additive engine components and includes raw materials with waste once', () => {
    const consumables = [{ row: 63, name: 'Sample wrap', kind: 'fixed', amount: 3 }] as const;
    const costs = [
      costProduct(product('A', 2, {
        wastePct: 0.5,
        labor: [{ row: 52, role: 'Sample crew', headcount: 1, salary: 30, allowance: null }],
        consumables: [...consumables], depreciationPerUnit: 4, overheadPerUnit: 5,
      }), false),
      costProduct(product('B', 4, {
        wastePct: 0.5,
        labor: [{ row: 52, role: 'Sample crew', headcount: 1, salary: 90, allowance: null }],
        consumables: [...consumables], depreciationPerUnit: 4, overheadPerUnit: 5,
      }), false),
    ];

    const segments = costComposition(costs);

    expect(segments.map(({ id, amount, widthPct }) => [id, amount.toNumber(), widthPct])).toEqual([
      ['material', 6, 30], ['labor', 2, 10], ['consumables', 3, 15], ['depreciation', 4, 20], ['overhead', 5, 25],
    ]);
  });
});
