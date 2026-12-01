// Golden day test: reads gitignored fixtures/; fails without them unless SKIP_GOLDEN=1.
// Logs and assertions carry only absolute differences, never workbook values.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { actualCost } from '../src/engine/actualCost';
import { standardCost } from '../src/engine/standardCost';
import type { DailyReport, MaterialMapping, PricePoint } from '../src/engine/types';
import { materialVariances } from '../src/engine/variances';
import { parseMixFixture, toStandardCostInput, type MixProduct } from '../src/import/mixFixture';

interface DayFixture {
  product: string;
  date: string;
  plates: number;
  areaPerPlateM2: number;
  areaM2: number;
  dayTotalPlates: number;
  sharePct: number;
  materials: { name: string; kg: number; pricePerKg: number }[];
  crewPerShift: number;
  overheadPerShift: number;
  packagingPerM2: number;
  mappings: MaterialMapping[];
  expected: {
    materialTotal: number;
    perM2: { material: number; labor: number; packaging: number; overhead: number; total: number };
    standard: number;
    difference: number;
    price: number;
    usageSarPerDay: number;
    usagePct: { recipeRow: number; pct: number }[];
  };
}

const MIX = new URL('../fixtures/mix.json', import.meta.url);
const DAY = new URL('../fixtures/day-golden.json', import.meta.url);
const TOLERANCE_SAR = 0.01;
const TOLERANCE_PCT_POINTS = 0.05;
const skipRequested = process.env.SKIP_GOLDEN === '1';
const skipped = skipRequested || !existsSync(MIX) || !existsSync(DAY);

const readJson = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));

function findProduct(id: string): MixProduct {
  const matches = parseMixFixture(readJson(MIX)).products
    .filter((p) => [p.sheet, p.code, p.oracleCode].includes(id));
  const [product] = matches;
  if (matches.length !== 1 || product === undefined) throw new RangeError('product must be exactly one match');
  return product;
}

function toReport(day: DayFixture): DailyReport {
  return {
    id: 'golden-day', date: day.date, status: 'draft',
    plates: day.plates, areaPerPlateM2: day.areaPerPlateM2, dayTotalPlates: day.dayTotalPlates,
    materials: day.materials.map(({ name, kg }) => ({ material: name, kg })),
    scrap: [], downtimeMin: 0, shiftMin: 480, notes: '',
  };
}

function computeDay() {
  const day = readJson(DAY) as DayFixture;
  const product = findProduct(day.product);
  const report = toReport(day);
  const prices: PricePoint[] = day.materials.map(({ name, pricePerKg }) =>
    ({ material: name, validFrom: day.date, validTo: null, pricePerKg }));
  const actual = actualCost(report, prices, day);
  const standard = standardCost(toStandardCostInput(product));
  const { recipe, faceYield, backYield, wastePct } = product;
  const variances = materialVariances({
    recipe, faceYield, backYield, wastePct, outputM2: actual.areaM2,
    mappings: day.mappings, materials: report.materials, prices, date: day.date,
  });
  return { day, actual, standard, variances };
}

function expectClose(label: string, actual: { toNumber(): number }, expected: number, tolerance = TOLERANCE_SAR): void {
  const diff = Math.abs(actual.toNumber() - expected);
  console.info(`golden day ${label}: abs diff ${diff.toExponential(2)}`);
  expect(diff, `${label} abs diff`).toBeLessThanOrEqual(tolerance);
}

test.skipIf(skipRequested)('the exported day fixtures are present', () => {
  expect(existsSync(MIX), 'fixtures/mix.json missing: export it or set SKIP_GOLDEN=1').toBe(true);
  expect(existsSync(DAY), 'fixtures/day-golden.json missing: export it or set SKIP_GOLDEN=1').toBe(true);
});

describe.skipIf(skipped)('golden: one production day', () => {
  test('output area and day share match', () => {
    const { day, actual } = computeDay();
    expectClose('area m2', actual.areaM2, day.areaM2);
    expectClose('share pct', actual.share.times(100), day.sharePct, TOLERANCE_PCT_POINTS);
  });

  test('actual cost per m2 matches', () => {
    const { day, actual } = computeDay();
    const { materialTotal, perM2 } = day.expected;
    expectClose('material total', actual.material, materialTotal);
    for (const key of ['material', 'labor', 'packaging', 'overhead', 'total'] as const) {
      expectClose(`${key} per m2`, actual.perM2[key], perM2[key]);
    }
  });

  test('standard cost, price and difference match', () => {
    const { day, actual, standard } = computeDay();
    expectClose('standard per m2', standard.totalCost, day.expected.standard);
    expectClose('price per m2', standard.price, day.expected.price);
    expectClose('actual minus standard', actual.perM2.total.minus(standard.totalCost), day.expected.difference);
  });

  test('material usage variance matches', () => {
    const { day, variances } = computeDay();
    expectClose('usage SAR per day', variances.totals.usage, day.expected.usageSarPerDay);
    for (const { recipeRow, pct } of day.expected.usagePct) {
      const usagePct = variances.rows.find((row) => row.recipeRow === recipeRow)?.usagePct;
      if (usagePct === undefined || usagePct === null) throw new RangeError('usagePct must be present');
      expectClose(`usage pct row ${recipeRow}`, usagePct.times(100), pct, TOLERANCE_PCT_POINTS);
    }
  });
});
