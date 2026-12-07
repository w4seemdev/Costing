import { describe, expect, it } from 'vitest';
import { dec } from '../src/engine/money';
import type { DailyReport } from '../src/engine/types';
import { canEdit, canSubmit, reversalEntry, validateReport } from '../src/engine/validateReport';
import type { Issue, ValidationContext } from '../src/engine/validateReport';

const report: DailyReport = {
  id: 'sample', date: '2026-08-10', status: 'draft',
  plates: 10, areaPerPlateM2: 2, dayTotalPlates: 20,
  materials: [{ material: 'X', kg: 240 }, { material: 'Y', kg: 160 }],
  scrap: [{ qty: 2, unit: 'plate', reason: 'cracked' }],
  downtimeMin: 20, shiftMin: 100, notes: 'sample notes',
};
const ctx: ValidationContext = {
  prices: [
    { material: 'X', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.6 },
    { material: 'Y', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.2 },
  ],
  mappings: [
    { recipeRow: 0, materials: ['X'], kind: 'cement' },
    { recipeRow: 1, materials: ['Y'], kind: 'other' },
  ],
};
const standardQty = [{ recipeRow: 0, sq: 240 }, { recipeRow: 1, sq: 160 }];

describe('validateReport', () => {
  it('accepts a valid report', () => {
    expect(validateReport(report, ctx)).toEqual([]);
  });

  const cases: [Issue, Partial<DailyReport>, Partial<ValidationContext>?][] = [
    [{ code: 'REPORT_LOCKED', severity: 'error', path: 'status', message: 'The report is approved and locked. Create a reversal entry to make a correction.' },
      { status: 'approved' }],
    [{ code: 'INVALID_PLATES', severity: 'error', path: 'plates', message: 'Enter valid production plate details.' },
      { plates: 2.5 }, { cementKgPerM2Range: [0, 1000] }],
    [{ code: 'PLATES_EXCEED_DAY_TOTAL', severity: 'error', path: 'plates', message: 'Product plates cannot exceed the daily plate total.' },
      { dayTotalPlates: 9 }],
    [{ code: 'AREA_NOT_FROM_PLATES', severity: 'error', path: 'declaredAreaM2', message: 'The declared area must equal the plate count multiplied by the area per plate.' },
      { declaredAreaM2: 20.02 }],
    [{ code: 'NO_MATERIALS', severity: 'error', path: 'materials', message: 'Add materials to the report.' },
      { materials: [] }, { cementKgPerM2Range: [0, 40] }],
    [{ code: 'NO_PRICE', severity: 'error', path: 'materials[1].material', message: 'No price is available for this material on the report date.' },
      {}, { prices: ctx.prices.slice(0, 1) }],
    [{ code: 'UNMAPPED_MATERIAL', severity: 'warning', path: 'materials[1].material', message: 'Map this material to a recipe row.' },
      {}, { mappings: ctx.mappings.slice(0, 1) }],
    [{ code: 'TOTAL_MISMATCH', severity: 'error', path: 'declaredMaterialKgTotal', message: 'The material quantities differ from the declared total.' },
      { declaredMaterialKgTotal: 400.02 }],
    [{ code: 'DOWNTIME_EXCEEDS_SHIFT', severity: 'error', path: 'downtimeMin', message: 'Downtime must fall within the shift duration.' },
      { downtimeMin: 101 }],
    [{ code: 'SCRAP_MISSING_UNIT', severity: 'error', path: 'scrap[0].unit', message: 'Choose a unit for the scrap quantity.' },
      { scrap: [{ qty: 2, unit: null, reason: 'cracked' }] }],
    [{ code: 'SCRAP_MISSING_REASON', severity: 'error', path: 'scrap[0].reason', message: 'Enter a reason for the scrap.' },
      { scrap: [{ qty: 2, unit: 'plate', reason: '  ' }] }],
    [{ code: 'USAGE_OUT_OF_TOLERANCE_NO_COMMENT', severity: 'error', path: 'materials', message: 'Material usage for X is outside tolerance. Add a comment.' },
      { materials: [{ material: 'X', kg: 253, comment: ' ' }, { material: 'Y', kg: 160 }] }, { standardQty }],
    [{ code: 'USAGE_OUT_OF_TOLERANCE', severity: 'warning', path: 'materials', message: 'Material usage for Y is outside tolerance. A comment is recorded.' },
      { materials: [{ material: 'X', kg: 240 }, { material: 'Y', kg: 177, comment: 'added to the mix' }] }, { standardQty }],
    [{ code: 'CEMENT_RATE_OUT_OF_RANGE', severity: 'warning', path: 'materials', message: 'Cement usage per square meter is outside the usual range.' },
      {}, { cementKgPerM2Range: [16, 40] }],
    [{ code: 'WEIGHT_OUT_OF_RANGE', severity: 'warning', path: 'materials', message: 'Weight per square meter is outside the expected range.' },
      {}, { weightSpec: { expectedKgPerM2: 20 } }],
  ];

  it.each(cases.map(([issue, change, context]) => ({ issue, change, context })))('returns $issue.code', ({ issue, change, context }) => {
    expect(validateReport({ ...report, ...change }, { ...ctx, ...context })).toEqual([issue]);
  });

  it.each<[Partial<DailyReport>, string]>([
    [{ plates: 0 }, 'plates'],
    [{ reverses: '', plates: 10 }, 'plates'],
    [{ areaPerPlateM2: 0 }, 'areaPerPlateM2'],
    [{ areaPerPlateM2: Infinity }, 'areaPerPlateM2'],
    [{ dayTotalPlates: 0 }, 'dayTotalPlates'],
    [{ dayTotalPlates: Infinity }, 'dayTotalPlates'],
  ])('reports the invalid production field in %o', (change, path) => {
    const issues = validateReport({ ...report, ...change }, ctx);

    expect(issues[0]).toMatchObject({ code: 'INVALID_PLATES', severity: 'error', path });
  });

  it('allows declared quantities to differ by exactly the tolerance', () => {
    const issues = validateReport({ ...report, declaredAreaM2: 20.01, declaredMaterialKgTotal: 399.99 }, ctx);

    expect(issues).toEqual([]);
  });

  it('rejects negative downtime', () => {
    expect(validateReport({ ...report, downtimeMin: -1 }, ctx).map(({ code }) => code)).toEqual(['DOWNTIME_EXCEEDS_SHIFT']);
  });

  it('accepts material usage exactly at the cement and other tolerances', () => {
    const materials = [{ material: 'X', kg: 228 }, { material: 'Y', kg: 176 }];

    expect(validateReport({ ...report, materials }, { ...ctx, standardQty })).toEqual([]);
  });

  it('compares usage with an exact decimal standard so the 5% boundary holds', () => {
    // 20/7 kg as a float rounds down, which pushes 3 kg (exactly +5%) past the tolerance.
    const exactQty = [{ recipeRow: 0, sq: dec(20).div(7) }, { recipeRow: 1, sq: dec(160) }];
    const materials = [{ material: 'X', kg: 3 }, { material: 'Y', kg: 160 }];

    const issues = validateReport({ ...report, materials }, { ...ctx, standardQty: exactQty, cementKgPerM2Range: [0, 1000] });

    expect(issues).toEqual([]);
  });

  it('skips nonpositive standards and unmapped standard rows', () => {
    const qty = [{ recipeRow: 0, sq: 0 }, { recipeRow: 1, sq: -1 }, { recipeRow: 2, sq: 10 }];

    expect(validateReport(report, { ...ctx, standardQty: qty })).toEqual([]);
  });

  it('requires a comment when a mapped quantity is outside tolerance and the comment is absent', () => {
    const materials = [{ material: 'X', kg: 225 }, { material: 'Y', kg: 160 }];

    expect(validateReport({ ...report, materials }, { ...ctx, standardQty }).map(({ code }) => code))
      .toEqual(['USAGE_OUT_OF_TOLERANCE_NO_COMMENT']);
  });

  it('distinguishes usage errors by naming every mapped material in each row', () => {
    const materials = [{ material: 'X', kg: 225 }, { material: 'Y', kg: 135 }];
    const mappings = [
      { recipeRow: 0, materials: ['X', 'Alternate X'], kind: 'cement' },
      { recipeRow: 1, materials: ['Y', 'Alternate Y'], kind: 'other' },
    ] as const;

    const issues = validateReport({ ...report, materials }, { ...ctx, standardQty, mappings });

    expect(issues.map(({ message }) => message)).toEqual([
      'Material usage for X and Alternate X is outside tolerance. Add a comment.',
      'Material usage for Y and Alternate Y is outside tolerance. Add a comment.',
    ]);
  });

  it('keeps the usage message readable when a mapping contains no names', () => {
    const mappings = [...ctx.mappings, { recipeRow: 2, materials: [], kind: 'other' }] as const;

    const issues = validateReport(report, { ...ctx, mappings, standardQty: [{ recipeRow: 2, sq: 50 }] });

    expect(issues.map(({ message }) => message)).toEqual(['Material usage is outside tolerance. Add a comment.']);
  });

  it('uses total good area and counts overlapping cement names once', () => {
    const change = { scrap: [{ qty: 4, unit: 'm2', reason: 'cracked' }] } as const;
    const mappings = [...ctx.mappings, { recipeRow: 2, materials: ['X'], kind: 'cement' }] as const;
    const issues = validateReport({ ...report, scrap: [...change.scrap] }, { ...ctx, mappings, cementKgPerM2Range: [15, 15] });

    expect(issues).toEqual([]);
  });

  it.each([[136, 204], [184, 276]])('accepts the exact weight limits with %s and %s kg', (cement, other) => {
    const materials = [{ material: 'X', kg: cement }, { material: 'Y', kg: other }];

    expect(validateReport({ ...report, materials }, { ...ctx, weightSpec: { expectedKgPerM2: 25 }, cementKgPerM2Range: [0, 40] }))
      .toEqual([]);
  });

  it('flags weight below the lower limit', () => {
    expect(validateReport(report, { ...ctx, weightSpec: { expectedKgPerM2: 30 } }).map(({ code }) => code))
      .toEqual(['WEIGHT_OUT_OF_RANGE']);
  });

  it('skips the cement rate without a cement mapping while still checking the total weight', () => {
    const mappings = [{ recipeRow: 1, kind: 'other', materials: ['X', 'Y'] }] as const;

    expect(validateReport(report, { ...ctx, mappings, weightSpec: { expectedKgPerM2: 20 } }).map(({ code }) => code))
      .toEqual(['WEIGHT_OUT_OF_RANGE']);
  });

  it('checks the cement rate when a cement mapping exists and the report has no cement', () => {
    const materials = [{ material: 'Y', kg: 160 }];

    expect(validateReport({ ...report, materials }, ctx).map(({ code }) => code))
      .toEqual(['CEMENT_RATE_OUT_OF_RANGE']);
  });

  it('skips rate and weight checks if there is no usable good area', () => {
    const scrap = [{ qty: 10, unit: 'plate', reason: 'cracked' }] as const;

    expect(validateReport({ ...report, scrap: [...scrap] }, { ...ctx, weightSpec: { expectedKgPerM2: 25 } })).toEqual([]);
  });

  it('returns issue codes in table order across multiple lines', () => {
    const materials = [{ material: 'X', kg: 260, comment: 'extra' }, { material: 'Y', kg: 135 }, { material: 'Z', kg: 2 }];
    const scrap = [{ qty: 1, unit: 'm2', reason: '' }, { qty: 1, unit: null, reason: 'cracked' }] as const;
    const issues = validateReport({ ...report, materials, scrap: [...scrap] }, { ...ctx, standardQty, prices: ctx.prices.slice(0, 1) });

    expect(issues.map(({ code, path }) => [code, path])).toEqual([
      ['NO_PRICE', 'materials[1].material'],
      ['NO_PRICE', 'materials[2].material'],
      ['UNMAPPED_MATERIAL', 'materials[2].material'],
      ['SCRAP_MISSING_UNIT', 'scrap[1].unit'],
      ['SCRAP_MISSING_REASON', 'scrap[0].reason'],
      ['USAGE_OUT_OF_TOLERANCE_NO_COMMENT', 'materials'],
      ['USAGE_OUT_OF_TOLERANCE', 'materials'],
    ]);
  });

  it('skips usage and weight rules on reversals but still checks declared totals and prices', () => {
    const reversed = reversalEntry({ ...report, declaredAreaM2: 20, declaredMaterialKgTotal: 400 }, 'reverse');
    const context = { ...ctx, standardQty, weightSpec: { expectedKgPerM2: 2 }, cementKgPerM2Range: [20, 40] } as const;
    expect(validateReport(reversed, context)).toEqual([]);

    const issues = validateReport(
      { ...reversed, declaredMaterialKgTotal: 400 }, { ...context, prices: ctx.prices.slice(0, 1) },
    );
    expect(issues.map(({ code }) => code)).toEqual(['NO_PRICE', 'TOTAL_MISMATCH']);
  });
});

describe('report workflow', () => {
  it('allows submission with no errors', () => {
    const warnings = validateReport(report, { ...ctx, mappings: ctx.mappings.slice(0, 1) });

    expect(canSubmit([])).toBe(true);
    expect(canSubmit(warnings)).toBe(true);
  });

  it('blocks submission when an error is present', () => {
    expect(canSubmit(validateReport({ ...report, status: 'approved' }, ctx))).toBe(false);
  });

  it.each([['draft', true], ['submitted', false], ['approved', false]] as const)('checks editability for %s', (status, expected) => {
    expect(canEdit({ ...report, status })).toBe(expected);
  });

  it('creates a reversal with new lines and leaves the original unchanged', () => {
    const approved: DailyReport = { ...report, status: 'approved', declaredAreaM2: 20, declaredMaterialKgTotal: 400 };
    const snapshot = structuredClone(approved);

    const reversed = reversalEntry(approved, 'reverse');

    expect(reversed).toEqual({
      ...snapshot, id: 'reverse', status: 'draft', reverses: 'sample', plates: -10,
      declaredAreaM2: -20, declaredMaterialKgTotal: -400,
      materials: [{ material: 'X', kg: -240 }, { material: 'Y', kg: -160 }],
      scrap: [{ qty: -2, unit: 'plate', reason: 'cracked' }],
    });
    expect(reversed.materials[0]).not.toBe(approved.materials[0]);
    expect(reversed.scrap[0]).not.toBe(approved.scrap[0]);
    expect(approved).toEqual(snapshot);
  });

  it('keeps optional totals absent when they were not declared', () => {
    const reversed = reversalEntry(report, 'reverse');

    expect(reversed).not.toHaveProperty('declaredAreaM2');
    expect(reversed).not.toHaveProperty('declaredMaterialKgTotal');
  });
});
