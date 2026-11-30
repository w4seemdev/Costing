import { describe, expect, it } from 'vitest';
import { priceOn } from '../src/engine/prices';
import type { PricePoint } from '../src/engine/types';

const prices: readonly PricePoint[] = [
  { material: 'A', validFrom: '2026-01-01', validTo: '2026-06-30', pricePerKg: 0.18 },
  { material: 'A', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.2 },
  { material: 'B', validFrom: '2026-01-01', validTo: null, pricePerKg: 0.1 },
];

describe('priceOn', () => {
  it.each([
    ['2026-08-10', 0.2],
    ['2026-03-01', 0.18],
    ['2026-06-30', 0.18],
    ['2026-07-01', 0.2],
    ['2025-12-31', null],
  ])('looks up the price of A on %s', (date, expected) => {
    expect(priceOn(prices, 'A', date)).toBe(expected);
  });

  it('returns null for an unknown material', () => {
    expect(priceOn(prices, 'C', '2026-08-10')).toBeNull();
  });

  it.each([false, true])('chooses the latest overlapping start date (reversed: %s)', (reverse) => {
    const overlapping = [
      ...prices,
      { material: 'A', validFrom: '2026-07-15', validTo: null, pricePerKg: 0 },
    ];

    expect(priceOn(reverse ? overlapping.reverse() : overlapping, 'A', '2026-08-10')).toBe(0);
  });

  it('keeps the first point when identical start dates overlap', () => {
    const tied = [...prices, { material: 'A', validFrom: '2026-07-01', validTo: null, pricePerKg: 0.3 }];

    expect(priceOn(tied, 'A', '2026-08-10')).toBe(0.2);
  });

  it('rejects a malformed date without including its value', () => {
    const run = () => priceOn(prices, 'A', '10/08/2026');

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^date must be in yyyy-mm-dd format$/);
  });
});
