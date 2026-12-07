import { describe, expect, it } from 'vitest';
import type Decimal from 'decimal.js';
import { actualCost } from '../src/engine/actualCost';
import { dec, sum } from '../src/engine/money';
import { standardCost } from '../src/engine/standardCost';
import type { DailyReport, PricePoint, ShiftCosts, StandardCostInput } from '../src/engine/types';
import { conversionVariances, materialVariances } from '../src/engine/variances';
import { dashboardModel } from '../demo/src/dashboardModel';
import { openReportReversal, resetReportExample } from '../demo/src/reportWorkflow';
import type { MixProduct } from '../src/import/mixFixture';

const standardInput: StandardCostInput = {
  recipe: [{ row: 1, faceKg: 12, backKg: null, pricePerKg: 0.5 }, { row: 2, faceKg: 18, backKg: null, pricePerKg: 0.1 }],
  faceYield: 6, backYield: 0, wastePct: 0.1,
  labor: [{ headcount: 1, salary: 100, allowance: null }], daysPerMonth: 10, productionPerShift: 10,
  consumables: [{ kind: 'fixed', amount: 0.4 }], depreciationPerUnit: 0.2, overheadPerUnit: 0.4, markupPct: 0.1,
};
const report: DailyReport = {
  id: 'Invariant sample', date: '2026-08-01', status: 'draft', plates: 10, areaPerPlateM2: 1, dayTotalPlates: 20,
  materials: [{ material: 'Alpha', kg: 20 }, { material: 'Beta', kg: 28 }],
  scrap: [{ qty: 2, unit: 'm2', reason: 'Sample breakage' }], downtimeMin: 0, shiftMin: 10, notes: '',
  declaredAreaM2: 10, declaredMaterialKgTotal: 48,
};
const prices: readonly PricePoint[] = [
  { material: 'Alpha', pricePerKg: 0.6, validFrom: '2026-01-01', validTo: null },
  { material: 'Beta', pricePerKg: 0.11, validFrom: '2026-01-01', validTo: null },
  { material: 'Unmapped sample', pricePerKg: 1, validFrom: '2026-01-01', validTo: null },
];
const costs: ShiftCosts = { crewPerShift: 10, overheadPerShift: 15, packagingPerM2: 0.6 };
const mappings = [
  { recipeRow: 0, kind: 'cement', materials: ['Alpha'] },
  { recipeRow: 1, kind: 'other', materials: ['Beta'] },
] as const;

function close(actual: Decimal, expected: Decimal) {
  expect(actual.minus(expected).abs().lt('0.00000000000001')).toBe(true);
}

function costGap(input: DailyReport) {
  const standard = standardCost(standardInput);
  const actual = actualCost(input, prices, costs);
  const material = materialVariances({
    ...standardInput, outputM2: actual.goodAreaM2, mappings, materials: input.materials, prices, date: input.date,
  }).totals;
  const conversion = conversionVariances(actual, standard);
  return {
    difference: actual.total.minus(standard.totalCost.times(actual.goodAreaM2)),
    explained: sum([material.usage, material.price, conversion.labor, conversion.overhead, conversion.packaging]),
    scrap: conversion.scrapCost,
  };
}

describe('demo costing invariants', () => {
  it('adds the five additive standard components exactly, including with a zero yield', () => {
    const cost = standardCost(standardInput);
    expect(sum([cost.rmWithWaste, cost.labor, cost.consumables, cost.depreciation, cost.overhead]).eq(cost.totalCost)).toBe(true);
  });

  it('reconciles mix and yield with usage for each mapped line and the total', () => {
    const { rows, totals } = materialVariances({
      ...standardInput, outputM2: 8, mappings, materials: report.materials, prices, date: report.date,
    });
    for (const variance of [...rows, totals]) close(variance.mix.plus(variance.yield), variance.usage);
  });

  it('reconciles actual minus standard on fully mapped output, with scrap reported separately', () => {
    const gap = costGap(report);
    close(gap.difference, gap.explained);
    expect(gap.scrap.gt(0)).toBe(true);
  });

  it('leaves unmapped actual material cost outside the mapped variance breakdown', () => {
    const gap = costGap({ ...report, materials: [...report.materials, { material: 'Unmapped sample', kg: 2 }] });
    close(gap.difference.minus(gap.explained), dec(2));
  });

  it('computes dashboard averages over all available rows and its composition adds to that average', () => {
    const catalog = [0.4, 0.6, 0.8].map((overheadPerUnit, catalogIndex) => ({
      product: {
        code: `Invented-${catalogIndex}`, sheet: 'Invented', oracleCode: null, description: 'Invented tile',
        label: 'Sample tile', group: 'Tiles', productionPerShift: 10, recipe: [], faceYield: null, backYield: null,
        wastePct: 0, labor: [], consumables: [], depreciationPerUnit: 0, overheadPerUnit,
        depreciationPerShift: 0, overheadPerShift: 0, markupPct: 0,
        expected: { M48: 0, K60: 0, I86: 0, I87: 0, I88: 0, I91: 0, I93: 0, I94: 0 },
      } satisfies MixProduct,
      catalogIndex, cost: standardCost({ ...standardInput, overheadPerUnit }),
    }));
    const dashboard = dashboardModel(catalog);
    close(dashboard.average!, sum(catalog.map(({ cost }) => cost.totalCost)).div(catalog.length));
    close(sum(dashboard.segments.map(({ amount }) => amount)), dashboard.average!);
  });

  it('reverses the original identifiers and signed inputs without changing the approved entry', () => {
    const approved = { ...report, status: 'approved' } as const;
    const reversal = openReportReversal(approved, null);
    expect(reversal).toMatchObject({ reverses: approved.id, plates: -10, declaredAreaM2: -10, declaredMaterialKgTotal: -48,
      materials: [{ kg: -20 }, { kg: -28 }], scrap: [{ qty: -2 }] });
    expect(approved).toEqual({ ...report, status: 'approved' });
  });

  it('restores exactly the original input, sale price, and calculated results after editing the draft', () => {
    const edited = resetReportExample(report, 20);
    edited.report.materials[0]!.kg = 1;
    edited.report.plates = 7;
    expect(actualCost(edited.report, prices, costs).total.eq(actualCost(report, prices, costs).total)).toBe(false);

    const reset = resetReportExample(report, 20);
    expect(reset.report).toEqual(report);
    expect(reset.salePrice).toBe(20);
    expect(actualCost(reset.report, prices, costs).total.eq(actualCost(report, prices, costs).total)).toBe(true);
  });
});
