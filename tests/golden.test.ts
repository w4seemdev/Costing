// Parity with the real workbook. Reads the gitignored fixtures/; fails without them unless SKIP_GOLDEN=1.
// Logs and assertions carry only absolute differences and sheet names, never workbook values.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { crewCostPerShift, standardCost } from '../src/engine/standardCost';
import { GOLDEN_CELLS, parseMixFixture, toStandardCostInput, unlinkedOverheadPerShift, type GoldenCell, type MixProduct } from '../src/import/mixFixture';

const FIXTURE = new URL('../fixtures/mix.json', import.meta.url);
const ANCHORS = new URL('../fixtures/anchors.json', import.meta.url);
const TOLERANCE_SAR = 0.01;
const ANCHOR_TOLERANCE_SAR = 1e-9;
const SHEET_COUNT = 71;

const skipRequested = process.env.SKIP_GOLDEN === '1';
const skipped = skipRequested || !existsSync(FIXTURE);

const readJson = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));
const loadProducts = (): MixProduct[] => parseMixFixture(readJson(FIXTURE)).products;

function computeCells(product: MixProduct): Record<GoldenCell, number> {
  const input = toStandardCostInput(product);
  const result = standardCost(input);
  return {
    M48: result.rmCost.toNumber(),
    K60: crewCostPerShift(input.labor, input.daysPerMonth).toNumber(),
    I86: result.rmWithWaste.toNumber(),
    I87: result.labor.toNumber(),
    I88: result.consumables.toNumber(),
    I91: result.totalCost.toNumber(),
    I93: result.price.toNumber(),
    I94: result.margin.toNumber(),
  };
}

test.skipIf(skipRequested)('the exported fixture is present', () => {
  expect(existsSync(FIXTURE), 'fixtures/mix.json is missing: run tools/export_fixtures.py first, or set SKIP_GOLDEN=1').toBe(true);
});

describe.skipIf(skipped)('golden: Mix.xlsx parity', () => {
  test(`covers all ${SHEET_COUNT} product sheets`, () => {
    expect(loadProducts()).toHaveLength(SHEET_COUNT);
  });

  test.each(GOLDEN_CELLS)('%s matches every sheet within 0.01 SAR', (cell) => {
    const worst = loadProducts()
      .map((product) => ({ sheet: product.sheet, diff: Math.abs(computeCells(product)[cell] - product.expected[cell]) }))
      .reduce((a, b) => (b.diff > a.diff ? b : a));

    console.info(`golden ${cell}: max abs diff ${worst.diff.toExponential(2)} (sheet ${worst.sheet})`);
    expect(worst.diff).toBeLessThanOrEqual(TOLERANCE_SAR);
  });

  test.skipIf(!existsSync(ANCHORS))('anchor sheets match at full precision', () => {
    const anchors = readJson(ANCHORS) as Record<string, Partial<Record<GoldenCell, number>>>;
    const products = loadProducts();

    for (const [code, cells] of Object.entries(anchors)) {
      const product = products.find((p) => p.code === code);
      expect(product, `anchor product ${code}`).toBeDefined();
      const actual = computeCells(product as MixProduct);
      for (const [cell, value] of Object.entries(cells) as [GoldenCell, number][]) {
        expect(Math.abs(actual[cell] - value), `${code} ${cell} abs diff`).toBeLessThanOrEqual(ANCHOR_TOLERANCE_SAR);
      }
    }
  });
});

// Corrected-mode targets are quoted to 2 decimals, so they are compared within half a halala.
const ANCHORS_1B = new URL('../fixtures/anchors-1b.json', import.meta.url);
const ROUNDED_TOLERANCE_SAR = 0.005;

interface LinkOverheadAnchor {
  oracleCode: string;
  before: number;
  after: number;
}

describe.skipIf(skipped || !existsSync(ANCHORS_1B))('golden: linked overhead (Phase 1b)', () => {
  test('moves the anchored products to their corrected total cost', () => {
    const { linkOverhead } = readJson(ANCHORS_1B) as { linkOverhead: LinkOverheadAnchor[] };
    const products = loadProducts();
    expect(linkOverhead.length).toBeGreaterThan(0);

    for (const anchor of linkOverhead) {
      const matches = products.filter((product) => product.oracleCode === anchor.oracleCode);
      expect(matches.length, 'sheets matching the anchored Oracle code').toBeGreaterThan(0);

      for (const product of matches) {
        const input = toStandardCostInput(product);
        const options = { linkOverhead: { overheadPerShift: unlinkedOverheadPerShift(product) } };
        const before = standardCost(input).totalCost.toNumber();
        const after = standardCost({ ...input, options }).totalCost.toNumber();
        console.info(`golden 1b ${product.sheet}: abs diff before ${Math.abs(before - anchor.before).toExponential(2)}, after ${Math.abs(after - anchor.after).toExponential(2)}`);
        expect(Math.abs(before - anchor.before), `${product.sheet} before abs diff`).toBeLessThanOrEqual(ROUNDED_TOLERANCE_SAR);
        expect(Math.abs(after - anchor.after), `${product.sheet} after abs diff`).toBeLessThanOrEqual(ROUNDED_TOLERANCE_SAR);
      }
    }
  });
});
