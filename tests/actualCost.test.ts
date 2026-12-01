import { describe, expect, it } from 'vitest';
import { actualCost } from '../src/engine/actualCost';
import type { DailyReport, PricePoint, ShiftCosts } from '../src/engine/types';

const prices: readonly PricePoint[] = [
  { material: 'A', validFrom: '2026-01-01', validTo: '2026-06-30', pricePerKg: 0.18 },
  { material: 'A', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.2 },
  { material: 'B', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.1 },
];
const costs: ShiftCosts = { crewPerShift: 800, overheadPerShift: 1200, packagingPerM2: 2 };
const report: DailyReport = {
  id: 'sample', date: '2026-08-10', status: 'draft',
  plates: 100, areaPerPlateM2: 0.5, dayTotalPlates: 400,
  materials: [{ material: 'A', kg: 1000 }, { material: 'B', kg: 500 }],
  scrap: [], downtimeMin: 48, shiftMin: 480, notes: '',
};

describe('actualCost', () => {
  it('calculates output and allocates shift costs by the product share of plates', () => {
    const result = actualCost(report, prices, costs);

    expect(result.areaM2.toNumber()).toBe(50);
    expect(result.scrapM2.toNumber()).toBe(0);
    expect(result.goodAreaM2.toNumber()).toBe(50);
    expect(result.share.toNumber()).toBe(0.25);
    expect(result.material.toNumber()).toBe(250);
    expect(result.labor.toNumber()).toBe(200);
    expect(result.overhead.toNumber()).toBe(300);
    expect(result.packaging.toNumber()).toBe(100);
    expect(result.total.toNumber()).toBe(850);
    expect(result.perM2.material.toNumber()).toBe(5);
    expect(result.perM2.labor.toNumber()).toBe(4);
    expect(result.perM2.overhead.toNumber()).toBe(6);
    expect(result.perM2.packaging.toNumber()).toBe(2);
    expect(result.perM2.total.toNumber()).toBe(17);
  });

  it('reports downtime separately from the total', () => {
    const result = actualCost(report, prices, costs);

    expect(result.downtimeCost.toNumber()).toBe(200);
    expect(actualCost({ ...report, downtimeMin: 0 }, prices, costs).total.toNumber()).toBe(result.total.toNumber());
  });

  it.each([
    { qty: 10, unit: 'plate', reason: 'cracked' },
    { qty: 5, unit: 'm2', reason: 'cracked' },
  ] as const)('charges packaging on the good area with scrap measured in $unit', (line) => {
    const result = actualCost({ ...report, scrap: [line] }, prices, costs);

    expect(result.scrapM2.toNumber()).toBe(5);
    expect(result.goodAreaM2.toNumber()).toBe(45);
    expect(result.packaging.toNumber()).toBe(90);
    expect(result.perM2.total.toNumber()).toBeCloseTo(840 / 45, 10);
  });

  it.each<[string, Partial<DailyReport>, RegExp]>([
    ['zero plates', { plates: 0 }, /^plates must be/],
    ['nonfinite plates', { plates: Infinity }, /^plates must be/],
    ['too many plates', { plates: 401 }, /^plates must be/],
    ['nonfinite day total', { dayTotalPlates: Infinity }, /^dayTotalPlates must be/],
    ['zero good area', { scrap: [{ qty: 100, unit: 'plate', reason: 'cracked' }] }, /^goodAreaM2 must be/],
    ['nonfinite good area', { areaPerPlateM2: Infinity }, /^goodAreaM2 must be/],
    ['zero shift minutes', { shiftMin: 0 }, /^shiftMin must be/],
    ['nonfinite shift minutes', { shiftMin: Infinity }, /^shiftMin must be/],
    ['missing scrap unit', { scrap: [{ qty: 1, unit: null, reason: 'cracked' }] }, /^scrap\[0\]\.unit must be/],
    ['missing price', { materials: [{ material: 'C', kg: 1 }] }, /^materials\[0\]\.material must be priced on report date$/],
    ['malformed date', { date: '10/08/2026' }, /^date must be/],
  ])('rejects %s', (_, patch, message) => {
    const run = () => actualCost({ ...report, ...patch }, prices, costs);

    expect(run).toThrow(RangeError);
    expect(run).toThrow(message);
  });
});
