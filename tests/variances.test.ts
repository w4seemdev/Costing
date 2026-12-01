import { describe, expect, it } from 'vitest';
import { actualCost } from '../src/engine/actualCost';
import { dec } from '../src/engine/money';
import { conversionVariances, materialVariances, recipeRowKgPerM2, standardQuantities } from '../src/engine/variances';
import type { DailyReport, PricePoint, StandardCostResult } from '../src/engine/types';
import type { MaterialVarianceInput } from '../src/engine/variances';

const input: MaterialVarianceInput = {
  recipe: [
    { row: 31, faceKg: 20, backKg: 10, pricePerKg: 0.5 },
    { row: 32, faceKg: 30, backKg: null, pricePerKg: 0.2 },
  ],
  faceYield: 10, backYield: 5, wastePct: 0.2, outputM2: 40,
  mappings: [
    { recipeRow: 0, materials: ['X'], kind: 'cement' },
    { recipeRow: 1, materials: ['Y', 'Z'], kind: 'other' },
  ],
  prices: [
    { material: 'X', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.6 },
    { material: 'Y', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.2 },
    { material: 'Z', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.2 },
  ],
  materials: [{ material: 'X', kg: 220 }, { material: 'Y', kg: 100 }, { material: 'Z', kg: 35 }],
  date: '2026-08-10',
};

describe('recipe quantities', () => {
  it('normalizes each side by its own yield', () => {
    const line = { row: 31, faceKg: 20, backKg: 10, pricePerKg: 0.5 };

    expect(recipeRowKgPerM2(line, 10, 5).toNumber()).toBe(4);
  });

  it.each([[null, 10], [0, 10], [20, null], [20, 0]])('skips a side with kg %s and yield %s', (faceKg, faceYield) => {
    const line = { row: 31, faceKg, backKg: 10, pricePerKg: 0.5 };

    expect(recipeRowKgPerM2(line, faceYield, 5).toNumber()).toBe(2);
  });

  it('grosses up quantities for waste at the given output', () => {
    expect(standardQuantities(input.recipe, 10, 5, 0.2, dec(40)).map((qty) => qty.toNumber())).toEqual([200, 150]);
  });

  it.each([-0.1, 1])('rejects waste outside the allowed fraction (%s)', (wastePct) => {
    const run = () => standardQuantities(input.recipe, 10, 5, wastePct, 40);

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^wastePct must be in \[0, 1\)$/);
  });
});

describe('materialVariances', () => {
  it('computes standard quantities, actual quantities and prices for each mapped row', () => {
    const { rows } = materialVariances(input);

    expect(rows.map(({ recipeRow, SQ, AQ, SP, AP }) => [recipeRow, SQ.toNumber(), AQ.toNumber(), SP.toNumber(), AP.toNumber()]))
      .toEqual([[0, 200, 220, 0.5, 0.6], [1, 150, 135, 0.2, 0.2]]);
  });

  it('reports usage, price, mix and yield for each row and in total', () => {
    const { rows, totals } = materialVariances(input);

    expect(rows.map((row) => row.usagePct?.toNumber())).toEqual([0.1, -0.1]);
    const expected = [[10, 22, 60 / 7, 10 / 7], [-3, 0, -24 / 7, 3 / 7], [7, 22, 36 / 7, 13 / 7]];
    expect([...rows, totals]).toHaveLength(expected.length);
    [...rows, totals].forEach(({ usage, price, mix, yield: yieldVariance }, i) => {
      expect(usage.toNumber()).toBe(expected[i]?.[0]);
      expect(price.toNumber()).toBe(expected[i]?.[1]);
      expect(mix.toNumber()).toBeCloseTo(expected[i]?.[2] ?? NaN, 10);
      expect(yieldVariance.toNumber()).toBeCloseTo(expected[i]?.[3] ?? NaN, 10);
      expect(mix.plus(yieldVariance).minus(usage).abs().toNumber()).toBeLessThan(1e-12);
    });
  });

  it('weights prices by kilograms across mapped lines', () => {
    const { rows } = materialVariances({
      ...input,
      prices: [...input.prices, { material: 'Z', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.5 }],
      materials: [{ material: 'Y', kg: 100 }, { material: 'Z', kg: 50 }],
    });

    expect(rows[1]?.AP.toNumber()).toBe(0.3);
    expect(rows[1]?.price.toNumber()).toBe(15);
  });

  it('uses the standard price when actual quantity is zero', () => {
    const { rows } = materialVariances({ ...input, prices: [], materials: [] });

    expect(rows[0]?.AQ.toNumber()).toBe(0);
    expect(rows[0]?.AP.toNumber()).toBe(0.5);
    expect(rows[0]?.price.toNumber()).toBe(0);
  });

  it('ignores unmapped recipe rows and report materials', () => {
    const { rows } = materialVariances({
      ...input, mappings: input.mappings.slice(0, 1), prices: input.prices.slice(0, 1),
    });

    expect(rows.map((row) => row.recipeRow)).toEqual([0]);
    expect(rows[0]?.mix.toNumber()).toBe(0);
    expect(rows[0]?.yield.toNumber()).toBe(10);
  });

  it('uses zero standard mix shares when total standard quantity is zero', () => {
    const { rows, totals } = materialVariances({ ...input, outputM2: 0 });

    expect(rows.map((row) => row.usagePct)).toEqual([null, null]);
    expect(totals.mix.toNumber()).toBe(totals.usage.toNumber());
    expect(totals.yield.toNumber()).toBe(0);
  });

  it('treats a blank standard price as zero', () => {
    const { rows } = materialVariances({
      ...input, recipe: [{ row: 31, faceKg: 20, backKg: 10, pricePerKg: null }], mappings: input.mappings.slice(0, 1),
    });

    expect(rows[0]?.SP.toNumber()).toBe(0);
    expect(rows[0]?.usage.toNumber()).toBe(0);
    expect(rows[0]?.price.toNumber()).toBe(132);
  });

  it('requires a price for mapped material consumption', () => {
    const run = () => materialVariances({ ...input, prices: input.prices.slice(1) });

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^materials\[0\]\.material must be priced on report date$/);
  });

  it('rejects a mapping without a corresponding recipe row', () => {
    const run = () => materialVariances({
      ...input, mappings: [{ recipeRow: 2, materials: ['X'], kind: 'cement' }],
    });

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^mappings\[0\]\.recipeRow must be a recipe index$/);
  });
});

describe('conversionVariances', () => {
  const report: DailyReport = {
    id: 'sample', date: '2026-08-10', status: 'draft',
    plates: 100, areaPerPlateM2: 0.5, dayTotalPlates: 400,
    materials: [{ material: 'A', kg: 1000 }, { material: 'B', kg: 500 }],
    scrap: [], downtimeMin: 48, shiftMin: 480, notes: '',
  };
  const prices: readonly PricePoint[] = [
    { material: 'A', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.2 },
    { material: 'B', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.1 },
  ];
  const costs = { crewPerShift: 800, overheadPerShift: 1200, packagingPerM2: 2 };
  const standard: StandardCostResult = {
    rmCost: dec(10), rmWithWaste: dec(10.5), labor: dec(3), consumables: dec(1.5),
    depreciation: dec(1), overhead: dec(4), totalCost: dec(20), price: dec(25), margin: dec(5),
  };

  it('compares actual and standard conversion costs over the good output', () => {
    const result = conversionVariances(actualCost(report, prices, costs), standard);

    expect(result.labor.toNumber()).toBe(50);
    expect(result.overhead.toNumber()).toBe(50);
    expect(result.packaging.toNumber()).toBe(25);
    expect(result.scrapCost.toNumber()).toBe(0);
  });

  it('values scrap at the standard total cost per square metre', () => {
    const actual = actualCost({ ...report, scrap: [{ qty: 10, unit: 'plate', reason: 'cracked' }] }, prices, costs);

    expect(conversionVariances(actual, standard).scrapCost.toNumber()).toBe(100);
  });
});
