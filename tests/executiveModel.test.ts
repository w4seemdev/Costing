import { describe, expect, it } from 'vitest';
import { costCatalog } from '../demo/src/catalog';
import { rankProducts, topContributors, varianceBridge } from '../demo/src/executiveModel';
import { dec } from '../src/engine/money';
import type { MixProduct } from '../src/import/mixFixture';

function product(code: string, label: string, pricePerKg: number, productionPerShift = 1): MixProduct {
  return {
    sheet: code, code, oracleCode: null, description: 'Invented paving product', label, group: 'Pavers', productionPerShift,
    recipe: [{ row: 31, name: 'Sample aggregate', faceKg: 1, backKg: null, pricePerKg }],
    faceYield: 1, backYield: null, wastePct: 0,
    labor: [], consumables: [], depreciationPerUnit: 0, overheadPerUnit: 0,
    depreciationPerShift: 0, overheadPerShift: 0, markupPct: 0,
    expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
  };
}

const longName = 'Invented paving material with a long description '.repeat(8).trim();

describe('rankProducts', () => {
  it('has no bars when the catalog is empty or all costs are missing', () => {
    expect(rankProducts([], 'highest')).toEqual([]);
    expect(rankProducts(costCatalog([product('X', 'Sample X', 2, 0)], false), 'lowest')).toEqual([]);
  });

  it('ranks a single zero cost with a finite width and preserves the full product name', () => {
    const rows = rankProducts(costCatalog([product('X', longName, 0)], false), 'highest');

    expect(rows.map(({ product, widthPct }) => [product.label, widthPct])).toEqual([[longName, 0]]);
  });

  it('limits each direction and uses stable indexes and the same maximum scale', () => {
    const catalog = costCatalog([
      product('A', 'Sample A', 5), product('B', 'Sample B', 1), product('C', 'Sample C', 5), product('D', 'Sample D', 10),
    ], false);
    const reordered = [...catalog].reverse();

    const highest = rankProducts(reordered, 'highest', 2);
    const lowest = rankProducts(reordered, 'lowest', 2);

    expect(highest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[3, 100], [0, 50]]);
    expect(lowest.map(({ catalogIndex, widthPct }) => [catalogIndex, widthPct])).toEqual([[1, 10], [0, 50]]);
    expect(reordered.map(({ catalogIndex }) => catalogIndex)).toEqual([3, 2, 1, 0]);
  });
});

function bridgeInput(standardPerM2: number, actualPerM2: number, area: number) {
  return {
    standardPerM2: dec(standardPerM2), actualPerM2: dec(actualPerM2), goodAreaM2: dec(area),
    material: { usage: dec(20), mix: dec(30), yield: dec(-10), price: dec(10) },
    conversion: { labor: dec(-20), overhead: dec(30), packaging: dec(-10), scrapCost: dec(20) },
  };
}

describe('varianceBridge', () => {
  it('bridges the cost gap using mix and yield once and reports scrap separately', () => {
    const result = varianceBridge(bridgeInput(10, 13, 10));

    expect(result.rows.map(({ id, kind, value, before, after }) => [id, kind, value.toNumber(), before.toNumber(), after.toNumber()]))
      .toEqual([
        ['standard', 'total', 10, 0, 10], ['mix', 'change', 3, 10, 13], ['yield', 'change', -1, 13, 12],
        ['price', 'change', 1, 12, 13], ['labor', 'change', -2, 13, 11], ['overhead', 'change', 3, 11, 14],
        ['packaging', 'change', -1, 14, 13], ['actual', 'total', 13, 0, 13],
      ]);
    expect(result.minimum.toNumber()).toBe(0);
    expect(result.maximum.toNumber()).toBe(14);
    expect(result.scrapPerM2.toNumber()).toBe(2);
  });

  it('adds an unexplained residual so the changes reconcile to the actual cost', () => {
    const result = varianceBridge(bridgeInput(10, 14, 10));
    const residual = result.rows.at(-2);

    expect(residual?.id).toBe('residual');
    expect([residual?.value, residual?.before, residual?.after].map((value) => value?.toNumber())).toEqual([1, 13, 14]);
    expect(result.rows.at(-1)?.value.toNumber()).toBe(14);
  });

  it('omits a residual smaller than the arithmetic tolerance', () => {
    const input = bridgeInput(10, 13, 10);
    const result = varianceBridge({ ...input, actualPerM2: input.actualPerM2.plus('0.0000000000001') });

    expect(result.rows.some(({ id }) => id === 'residual')).toBe(false);
  });

  it('scales a change spanning negative and positive running costs', () => {
    const input = bridgeInput(2, 1, 1);
    const result = varianceBridge({
      ...input,
      material: { usage: dec(-4), mix: dec(-4), yield: dec(0), price: dec(0) },
      conversion: { labor: dec(0), overhead: dec(0), packaging: dec(0), scrapCost: dec(0) },
    });

    expect([result.minimum.toNumber(), result.maximum.toNumber()]).toEqual([-2, 2]);
    expect(result.rows.find(({ id }) => id === 'mix')).toMatchObject({ offsetPct: 0, widthPct: 100 });
    expect(result.rows.find(({ id }) => id === 'standard')).toMatchObject({ offsetPct: 50, widthPct: 50 });
  });

  it('produces finite geometry on zero area and a zero cost range', () => {
    const result = varianceBridge(bridgeInput(0, 0, 0));

    expect(result.rows.every(({ offsetPct, widthPct, value }) => offsetPct === 0 && widthPct === 0 && value.isZero())).toBe(true);
    expect(result.scrapPerM2.toNumber()).toBe(0);
  });
});

describe('topContributors', () => {
  it('returns an empty list without materials', () => {
    expect(topContributors([])).toEqual([]);
  });

  it('ranks signed net effects by absolute value and retains input order for ties', () => {
    const materials = [
      { id: 8, name: longName, usage: dec(2), price: dec(-6) },
      { id: 2, name: 'Sample pigment', usage: dec(1), price: dec(3) },
      { id: 1, name: 'Sample aggregate', usage: dec(6), price: dec(-5) },
    ];

    const rows = topContributors(materials, 2);

    expect(rows.map(({ id, name, value, widthPct }) => [id, name, value.toNumber(), widthPct])).toEqual([
      [8, longName, -4, 100], [2, 'Sample pigment', 4, 100],
    ]);
  });

  it('keeps a single zero contributor with zero width', () => {
    const rows = topContributors([{ id: 0, name: 'Sample sand', usage: dec(-1), price: dec(1) }]);

    expect(rows.map(({ id, value, widthPct }) => [id, value.toNumber(), widthPct])).toEqual([[0, 0, 0]]);
  });
});
