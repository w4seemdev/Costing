// Synthetic tests for the Mix.xlsx fixture adapter. Invented numbers only, no company data.
import { describe, expect, it } from 'vitest';
import { standardCost } from '../src/engine/standardCost';
import { GOLDEN_CELLS, parseMixFixture, toStandardCostInput, unlinkedOverheadPerShift } from '../src/import/mixFixture';

const SAND = { row: 31, name: 'Sand', faceKg: 10, backKg: null, pricePerKg: 0.5 };
const RESIN = { row: 32, name: 'Resin', faceKg: null, backKg: 40, pricePerKg: 0.25 };
const OPERATOR = { row: 52, role: 'Operator', headcount: 2, salary: 1200, allowance: 300 };
const PALLET = { row: 75, name: 'Pallet', kind: 'perPallet', price: 20, unitsPerPallet: 10 };
const FILM = { row: 76, name: 'Film', kind: 'fixed', amount: 0.3 };
const STRAP = { row: 77, name: 'Strap', kind: 'qtyTimesPrice', qty: 2, price: 0.1 };
const EXPECTED = { M48: 1.5, K60: 100, I86: 2, I87: 0.5, I88: 2.5, I91: 6, I93: 9, I94: 3 };

function syntheticProduct(): Record<string, unknown> {
  return {
    sheet: 'PR-9999',
    code: '9999',
    oracleCode: 'TEST-9999',
    description: 'Synthetic tile',
    label: 'Synthetic 40x40',
    group: 'Test group',
    productionPerShift: 200,
    recipe: [SAND, RESIN],
    faceYield: 5,
    backYield: 20,
    wastePct: 0.25,
    labor: [OPERATOR],
    consumables: [PALLET, FILM, STRAP],
    depreciationPerUnit: 0.4,
    overheadPerUnit: 0.6,
    depreciationPerShift: 80,
    overheadPerShift: 120,
    markupPct: 0.5,
    expected: EXPECTED,
  };
}

function fixture(productPatch: Record<string, unknown> = {}, rootPatch: Record<string, unknown> = {}): unknown {
  return {
    source: 'synthetic.xlsx',
    productCount: 1,
    missingCodes: [],
    skipped: [],
    warnings: [],
    products: [{ ...syntheticProduct(), ...productPatch }],
    ...rootPatch,
  };
}

describe('parseMixFixture', () => {
  it('parses a product that the engine then costs like the workbook', () => {
    const parsed = parseMixFixture(fixture());
    expect(Object.keys(parsed).sort()).toEqual(['productCount', 'products', 'source']);
    const product = parsed.products[0]!;
    const input = toStandardCostInput(product);
    expect(input.daysPerMonth).toBe(30);
    const result = standardCost(input);
    expect(result.totalCost.toString()).toBe('6');
    expect(result.price.toString()).toBe('9');
    expect(Object.keys(product.expected)).toEqual([...GOLDEN_CELLS]);
  });

  it('keeps a blank allowance and a missing Oracle code as null', () => {
    const parsed = parseMixFixture(fixture({ oracleCode: null, labor: [{ ...OPERATOR, allowance: null }] }));
    expect(parsed.products[0]!.oracleCode).toBeNull();
    expect(parsed.products[0]!.labor[0]!.allowance).toBeNull();
  });

  it('never echoes the offending value in the error', () => {
    let message = '';
    try {
      parseMixFixture(fixture({ recipe: [{ ...SAND, pricePerKg: 'SECRET-PRICE' }] }));
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/products\[0\]\.recipe\[0\]\.pricePerKg/);
    expect(message).not.toContain('SECRET-PRICE');
  });

  const invalid: [string, unknown, RegExp][] = [
    ['a null root', null, /root must be an object/],
    ['products as an object', fixture({}, { products: {} }), /products must be an array/],
    ['a product that is an array', fixture({}, { products: [[]] }), /products\[0\] must be an object/],
    ['a recipe that is a string', fixture({ recipe: 'none' }), /products\[0\]\.recipe must be an array/],
    ['a recipe line that is a number', fixture({ recipe: [42] }), /products\[0\]\.recipe\[0\] must be an object/],
    ['a kg written as text', fixture({ recipe: [{ ...SAND, faceKg: '10' }] }), /recipe\[0\]\.faceKg must be a finite number/],
    ['a missing sheet name', fixture({ sheet: undefined }), /products\[0\]\.sheet must be a string/],
    ['an unknown consumable kind', fixture({ consumables: [{ ...FILM, kind: 'perBag' }] }), /consumables\[0\]\.kind must be perPallet/],
    ['a missing golden cell', fixture({ expected: { ...EXPECTED, I91: undefined } }), /expected\.I91 must be a finite number/],
    ['a null expected block', fixture({ expected: null }), /products\[0\]\.expected must be an object/],
    ['a product count that disagrees', fixture({}, { productCount: 2 }), /productCount must be equal to products\.length \(1\)/],
    ['an allowance written as text', fixture({ labor: [{ ...OPERATOR, allowance: '300' }] }), /labor\[0\]\.allowance must be a finite number/],
    ['a numeric Oracle code', fixture({ oracleCode: 9999 }), /products\[0\]\.oracleCode must be a string/],
    ['a missing qty', fixture({ consumables: [{ ...STRAP, qty: undefined }] }), /consumables\[0\]\.qty must be a finite number/],
    ['an infinite pallet price', fixture({ consumables: [{ ...PALLET, price: Infinity }] }), /consumables\[0\]\.price must be a finite number/],
  ];
  it.each(invalid)('rejects %s with a TypeError naming the path', (_, data, message) => {
    const run = () => parseMixFixture(data);
    expect(run).toThrow(TypeError);
    expect(run).toThrow(message);
  });
});

describe('unlinkedOverheadPerShift', () => {
  it('adds the two per-shift amounts the sheet records outside the cost chain', () => {
    const product = parseMixFixture(fixture({ depreciationPerShift: 70, overheadPerShift: 30 })).products[0]!;

    expect(unlinkedOverheadPerShift(product)).toBe(100);
  });
});
