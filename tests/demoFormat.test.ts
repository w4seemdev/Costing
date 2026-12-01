import { describe, expect, it } from 'vitest';
import { money, percent, quantity } from '../demo/src/format';
import { dec } from '../src/engine/money';

describe('demo number formatting', () => {
  it('shows money with two US-English decimals', () => {
    expect(money(dec(1200.3))).toBe('1,200.30');
    expect(money(0)).toBe('0.00');
  });

  it('keeps units and fractional percentages distinct', () => {
    expect(quantity(dec(1200.125))).toBe('1,200.13');
    expect(percent(dec(-0.025))).toBe('-2.50%');
  });

  it.each([NaN, Infinity, -Infinity, dec(Infinity)])('shows a dash for unavailable amounts (%s)', (value) => {
    expect([money(value), quantity(value), percent(value)]).toEqual(['—', '—', '—']);
  });
});
