// Synthetic tests for the standard-cost engine. Invented numbers only, no company data.
// The base numbers are chosen so every step divides exactly and results compare as strings.
import { describe, expect, it } from 'vitest';
import { standardCost } from '../src/engine/standardCost';
import type { ConsumableLine, StandardCostInput, StandardCostResult } from '../src/engine/types';

function baseInput(): StandardCostInput {
  return {
    recipe: [
      { row: 31, faceKg: 10, backKg: null, pricePerKg: 0.5 }, // face: 10 * 0.5 / 5 = 1
      { row: 32, faceKg: null, backKg: 40, pricePerKg: 0.25 }, // back: 40 * 0.25 / 20 = 0.5
    ],
    faceYield: 5,
    backYield: 20,
    wastePct: 0.25, // 1.5 / 0.75 = 2
    labor: [{ headcount: 2, salary: 1200, allowance: 300 }], // 2 * 1500 / 30 = 100 per shift
    daysPerMonth: 30,
    productionPerShift: 200, // 100 / 200 = 0.5 per unit
    consumables: [
      { kind: 'perPallet', price: 20, unitsPerPallet: 10 }, // 2
      { kind: 'fixed', amount: 0.3 },
      { kind: 'qtyTimesPrice', qty: 2, price: 0.1 }, // 0.2
    ],
    depreciationPerUnit: 0.4,
    overheadPerUnit: 0.6,
    markupPct: 0.5,
  };
}

function asStrings(result: StandardCostResult): Record<string, string> {
  return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, value.toString()]));
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('standardCost', () => {
  it('computes every cost component for a two-layer recipe', () => {
    expect(asStrings(standardCost(baseInput()))).toEqual({
      rmCost: '1.5',
      rmWithWaste: '2',
      labor: '0.5',
      consumables: '2.5',
      depreciation: '0.4',
      overhead: '0.6',
      totalCost: '6',
      price: '9',
      margin: '3',
    });
  });

  it('costs a face-only recipe', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      recipe: [{ row: 31, faceKg: 10, backKg: null, pricePerKg: 0.5 }],
      backYield: null,
    };
    expect(standardCost(input).rmCost.toString()).toBe('1');
  });

  it('costs a back-only recipe', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      recipe: [{ row: 32, faceKg: null, backKg: 40, pricePerKg: 0.25 }],
      faceYield: null,
    };
    expect(standardCost(input).rmCost.toString()).toBe('0.5');
  });

  it.each([
    ['face', { faceYield: 0 }, '0.5'],
    ['back', { backYield: 0 }, '1'],
    ['face (blank)', { faceYield: null }, '0.5'],
  ] as const)('gives 0 for the %s side when its yield is zero or blank (Excel IFERROR)', (_, patch, rm) => {
    expect(standardCost({ ...baseInput(), ...patch }).rmCost.toString()).toBe(rm);
  });

  it('counts a blank kg or a blank price as zero', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      recipe: [
        { row: 31, faceKg: 10, backKg: null, pricePerKg: null },
        { row: 32, faceKg: null, backKg: 40, pricePerKg: 0.25 },
      ],
    };
    expect(standardCost(input).rmCost.toString()).toBe('0.5');
  });

  it('sums rows that share a material name, because lines are keyed by row', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      recipe: [
        { row: 38, faceKg: 2, backKg: 4, pricePerKg: 0.5 },
        { row: 39, faceKg: 3, backKg: 6, pricePerKg: 0.25 },
      ],
      faceYield: 1, // (1 + 0.75) / 1
      backYield: 2, // (2 + 1.5) / 2
    };
    expect(standardCost(input).rmCost.toString()).toBe('3.5');
  });

  it('treats a blank allowance as zero', () => {
    const input: StandardCostInput = { ...baseInput(), labor: [{ headcount: 2, salary: 1500, allowance: null }] };
    expect(standardCost(input).labor.toString()).toBe('0.5');
  });

  it('sums labor lines into a per-shift crew cost and spreads it over the shift output', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      labor: [
        { headcount: 3, salary: 900, allowance: 100 }, // 100 per shift
        { headcount: 1, salary: 600, allowance: null }, // 20 per shift
      ],
    };
    expect(standardCost(input).labor.toString()).toBe('0.6');
  });

  const consumableCases: [ConsumableLine, string][] = [
    [{ kind: 'perPallet', price: 30, unitsPerPallet: 12 }, '2.5'],
    [{ kind: 'qtyTimesPrice', qty: 3, price: 0.15 }, '0.45'],
    [{ kind: 'fixed', amount: 0.7 }, '0.7'],
  ];
  it.each(consumableCases)('costs a %o consumable line', (line, cost) => {
    expect(standardCost({ ...baseInput(), consumables: [line] }).consumables.toString()).toBe(cost);
  });

  it('adds money in decimal, not binary floating point', () => {
    const input: StandardCostInput = {
      ...baseInput(),
      consumables: [
        { kind: 'fixed', amount: 0.1 },
        { kind: 'fixed', amount: 0.2 },
      ],
    };
    expect(standardCost(input).consumables.toString()).toBe('0.3');
  });

  it('prices at cost when the markup is zero', () => {
    const result = standardCost({ ...baseInput(), markupPct: 0 });
    expect(result.price.toString()).toBe('6');
    expect(result.margin.toString()).toBe('0');
  });

  it('leaves raw material unchanged when waste is zero', () => {
    const result = standardCost({ ...baseInput(), wastePct: 0 });
    expect(result.rmWithWaste.toString()).toBe(result.rmCost.toString());
  });

  const invalid: [string, (input: StandardCostInput) => StandardCostInput, RegExp][] = [
    ['a negative face kg', (i) => ({ ...i, recipe: [{ row: 31, faceKg: -1, backKg: null, pricePerKg: 1 }] }), /recipe\[row 31\]\.faceKg/],
    ['a NaN price', (i) => ({ ...i, recipe: [{ row: 33, faceKg: 1, backKg: null, pricePerKg: Number.NaN }] }), /recipe\[row 33\]\.pricePerKg/],
    ['an infinite back kg', (i) => ({ ...i, recipe: [{ row: 34, faceKg: null, backKg: Infinity, pricePerKg: 1 }] }), /recipe\[row 34\]\.backKg/],
    ['a negative face yield', (i) => ({ ...i, faceYield: -1 }), /faceYield/],
    ['a negative back yield', (i) => ({ ...i, backYield: -1 }), /backYield/],
    ['a waste of 100%', (i) => ({ ...i, wastePct: 1 }), /wastePct/],
    ['a negative waste', (i) => ({ ...i, wastePct: -0.1 }), /wastePct/],
    ['a negative salary', (i) => ({ ...i, labor: [{ headcount: 1, salary: -5, allowance: null }] }), /labor\[0\]\.salary/],
    ['a NaN headcount', (i) => ({ ...i, labor: [{ headcount: Number.NaN, salary: 5, allowance: null }] }), /labor\[0\]\.headcount/],
    ['a negative allowance', (i) => ({ ...i, labor: [{ headcount: 1, salary: 5, allowance: -1 }] }), /labor\[0\]\.allowance/],
    ['zero days per month', (i) => ({ ...i, daysPerMonth: 0 }), /daysPerMonth/],
    ['zero production per shift', (i) => ({ ...i, productionPerShift: 0 }), /productionPerShift/],
    ['zero units per pallet', (i) => ({ ...i, consumables: [{ kind: 'perPallet', price: 1, unitsPerPallet: 0 }] }), /consumables\[0\]\.unitsPerPallet/],
    ['a negative pallet price', (i) => ({ ...i, consumables: [{ kind: 'perPallet', price: -1, unitsPerPallet: 5 }] }), /consumables\[0\]\.price/],
    ['a negative fixed amount', (i) => ({ ...i, consumables: [{ kind: 'fixed', amount: -0.1 }] }), /consumables\[0\]\.amount/],
    ['a negative qty', (i) => ({ ...i, consumables: [{ kind: 'qtyTimesPrice', qty: -1, price: 1 }] }), /consumables\[0\]\.qty/],
    ['a negative depreciation', (i) => ({ ...i, depreciationPerUnit: -1 }), /depreciationPerUnit/],
    ['a negative overhead', (i) => ({ ...i, overheadPerUnit: -1 }), /overheadPerUnit/],
    ['a negative markup', (i) => ({ ...i, markupPct: -0.1 }), /markupPct/],
    ['a string that slipped in from JSON', (i) => ({ ...i, productionPerShift: '200' as unknown as number }), /productionPerShift/],
    ['an unknown consumable kind', (i) => ({ ...i, consumables: [{ kind: 'perBag' } as unknown as ConsumableLine] }), /consumables\[0\]\.kind/],
  ];
  it.each(invalid)('rejects %s with a clear RangeError', (_, mutate, message) => {
    const run = () => standardCost(mutate(baseInput()));
    expect(run).toThrow(RangeError);
    expect(run).toThrow(message);
  });

  it('does not mutate its input', () => {
    const input = deepFreeze(baseInput());
    const snapshot = structuredClone(input);
    standardCost(input);
    expect(input).toEqual(snapshot);
  });
});

describe('standardCost options (corrected mode, all off by default)', () => {
  // baseInput weighs 10/5 + 40/20 = 4 kg per m2, and 100 mm at 80 kg/m3 weighs 8 kg per m2.
  const DOUBLE_WEIGHT = { thicknessMm: 100, densityKgM3: 80 };

  it('keeps Excel parity when the options object is empty', () => {
    expect(asStrings(standardCost({ ...baseInput(), options: {} }))).toEqual(asStrings(standardCost(baseInput())));
  });

  it('linkOverhead adds the per-shift overhead divided by production on top of the cell value', () => {
    const result = standardCost({ ...baseInput(), options: { linkOverhead: { overheadPerShift: 100 } } });

    expect(asStrings(result)).toMatchObject({ overhead: '1.1', totalCost: '6.5', price: '9.75', margin: '3.25' });
  });

  it('weightYield scales raw material cost to the product weight, keeping the face/back split', () => {
    const result = standardCost({ ...baseInput(), options: { weightYield: DOUBLE_WEIGHT } });

    expect(asStrings(result)).toMatchObject({ rmCost: '3', rmWithWaste: '4', labor: '0.5', totalCost: '8' });
  });

  it('weightYield ignores the kg of a side that has no yield', () => {
    // Only the face counts: 2 kg per m2 at cost 1, scaled to 8 kg per m2.
    const result = standardCost({ ...baseInput(), backYield: null, options: { weightYield: DOUBLE_WEIGHT } });

    expect(result.rmCost.toString()).toBe('4');
  });

  it.each([
    ['negative overhead', { linkOverhead: { overheadPerShift: -1 } }, 'options.linkOverhead.overheadPerShift'],
    ['zero thickness', { weightYield: { thicknessMm: 0, densityKgM3: 80 } }, 'options.weightYield.thicknessMm'],
    ['NaN density', { weightYield: { thicknessMm: 100, densityKgM3: Number.NaN } }, 'options.weightYield.densityKgM3'],
  ])('rejects %s', (_name, options, message) => {
    const run = () => standardCost({ ...baseInput(), options });

    expect(run).toThrow(RangeError);
    expect(run).toThrow(message);
  });

  it('refuses weightYield when no side has a recipe weight to scale', () => {
    const run = () => standardCost({ ...baseInput(), faceYield: null, backYield: null, options: { weightYield: DOUBLE_WEIGHT } });

    expect(run).toThrow(RangeError);
    expect(run).toThrow('options.weightYield');
  });
});
