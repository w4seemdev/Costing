import { describe, expect, it } from 'vitest';
import { costProduct, type CostedProduct } from '../demo/src/catalog';
import { dashboardCategories, dashboardInsight, filterDashboard, paginateDashboard } from '../demo/src/dashboardFilters';
import { dec } from '../src/engine/money';
import type { MixProduct } from '../src/import/mixFixture';

const sample: MixProduct = {
  sheet: 'Sample', code: 'SAMPLE', oracleCode: null, description: 'Invented product', label: 'Sample', group: 'Pavers',
  productionPerShift: 1, recipe: [], faceYield: null, backYield: null, wastePct: 0,
  labor: [], consumables: [], depreciationPerUnit: 0, overheadPerUnit: 0,
  depreciationPerShift: 0, overheadPerShift: 0, markupPct: 0,
  expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
};

const zeroCost = costProduct(sample, false);
const longName = 'Invented product with a long description '.repeat(8).trim();

function entry(catalogIndex: number, label: string, code: string, group: string): CostedProduct {
  return { catalogIndex, product: { ...sample, label, code, group }, cost: zeroCost };
}

describe('dashboard filtering', () => {
  it('lists unique, sorted source groups and omits blanks', () => {
    const catalog = [
      entry(0, 'A', 'A', ' Pavers '), entry(1, 'B', 'B', 'Blocks'), entry(2, 'C', 'C', 'Pavers'), entry(3, 'D', 'D', '   '),
    ];

    expect(dashboardCategories(catalog)).toEqual(['Blocks', 'Pavers']);
    expect(dashboardCategories([])).toEqual([]);
  });

  it('combines the source category with literal, case-insensitive search by code', () => {
    const catalog = [
      entry(0, longName, '[A+2]', ' Pavers '), entry(1, 'Sample paver', '[A+3]', 'Blocks'), entry(2, 'A regular paver', 'A-4', 'Pavers'),
    ];

    const products = filterDashboard(catalog, '  [a+  ', 'Pavers');

    expect(products.map(({ catalogIndex, product }) => [catalogIndex, product.label])).toEqual([[0, longName]]);
  });

  it('includes all groups with an empty category and matches an Arabic name literally', () => {
    const catalog = [entry(0, 'بلاط رصف', 'A', ''), entry(1, 'Sample block', 'B', 'Blocks')];

    expect(filterDashboard(catalog, '', '')).toHaveLength(2);
    expect(filterDashboard(catalog, '  رصف  ', '').map(({ catalogIndex }) => catalogIndex)).toEqual([0]);
    expect(filterDashboard(catalog, '.*', '')).toEqual([]);
    expect(filterDashboard(catalog, '', 'Pavers')).toEqual([]);
  });
});

describe('paginateDashboard', () => {
  it('keeps the empty result on the first page', () => {
    expect(paginateDashboard([], 7)).toEqual({ rows: [], page: 1, pageCount: 1 });
  });

  it('uses eight rows per page in a catalog with hundreds of items', () => {
    const rows = Array.from({ length: 257 }, (_, i) => i + 1);

    expect(paginateDashboard(rows, 3)).toEqual({ rows: [17, 18, 19, 20, 21, 22, 23, 24], page: 3, pageCount: 33 });
    expect(paginateDashboard(rows, 500)).toEqual({ rows: [257], page: 33, pageCount: 33 });
  });

  it('clamps below the start and handles unavailable or fractional page requests', () => {
    const rows = Array.from({ length: 16 }, (_, i) => i + 1);

    expect(paginateDashboard(rows, -5).page).toBe(1);
    expect(paginateDashboard(rows, NaN).page).toBe(1);
    expect(paginateDashboard(rows, 2.9).page).toBe(2);
  });
});

describe('dashboardInsight', () => {
  it('gives no insight when a product cost or comparison basis is unavailable', () => {
    const product = entry(0, longName, 'A', 'Pavers');

    expect(dashboardInsight(undefined, dec(5))).toBeNull();
    expect(dashboardInsight({ ...product, cost: null }, dec(5))).toBeNull();
    expect(dashboardInsight(product, null)).toBeNull();
  });

  it('rounds price and percent comparison from Decimal and preserves the full name', () => {
    const product = entry(0, longName, 'A', 'Pavers');
    const highest = { ...product, cost: { ...zeroCost, totalCost: dec(1).plus('0.00499999999999999') } };

    expect(dashboardInsight(highest, dec(1))).toEqual({ name: longName, price: '1.00', comparison: 'That is 0.50% above the simple average.' });
  });

  it('handles an equal or zero average without a percent division', () => {
    const product = entry(0, longName, 'A', 'Pavers');
    const highest = { ...product, cost: { ...zeroCost, totalCost: dec(2) } };

    expect(dashboardInsight(highest, dec(2))?.comparison).toBe('That equals the simple average.');
    expect(dashboardInsight(highest, dec(0))?.comparison).toBe('The simple average is zero.');
  });

  it('shows small nonzero or below-average comparisons without a misleading sign', () => {
    const product = entry(0, longName, 'A', 'Pavers');
    const highest = { ...product, cost: { ...zeroCost, totalCost: dec(2) } };

    expect(dashboardInsight(highest, dec(2).plus('0.000001'))?.comparison).toBe('That is less than 0.01% below the simple average.');
    expect(dashboardInsight(highest, dec(4))?.comparison).toBe('That is 50.00% below the simple average.');
  });
});
