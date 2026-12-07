import { describe, expect, it } from 'vitest';
import { money, percent, quantity, varianceMoney, variancePercent } from '../demo/src/format';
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

  it('rounds Decimal money from the exact value instead of a number conversion', () => {
    expect(money(dec(1).plus('0.00499999999999999'))).toBe('1.00');
  });

  it('preserves Decimal digits when formatting a grouped currency amount', () => {
    expect(money(dec(0).plus('1234567890123456.78'))).toBe('1,234,567,890,123,456.78');
  });

  it('formats a Decimal fraction as a percent without early rounding', () => {
    expect(percent(dec(0).plus('0.0100499999999999999'))).toBe('1.00%');
  });

  it('displays rounded and native negative zero without a sign', () => {
    expect(money(dec(-0.001))).toBe('0.00');
    expect(quantity(-0)).toBe('0');
    expect(percent(dec(-0.00001))).toBe('0.00%');
  });

  it.each([NaN, Infinity, -Infinity, dec(NaN), dec(Infinity), dec(-Infinity)])('shows a dash for unavailable amounts (%s)', (value) => {
    expect([money(value), quantity(value), percent(value)]).toEqual(['—', '—', '—']);
  });
});

describe('variance money formatting', () => {
  it.each([[0.005, '+0.01'], [-0.005, '-0.01'], [0, '0.00'], [0.001, '<0.01'], [-0.001, '<0.01']] as const)(
    'formats variance %s without a misleading signed zero', (variance, expected) => {
      expect(varianceMoney(dec(variance))).toBe(expected);
    },
  );
});

describe('variance percentage formatting', () => {
  it.each([[0.025, '+2.50%'], [-0.025, '-2.50%'], [0, '0.00%'], [0.00001, '<0.01%'], [-0.00001, '<0.01%']] as const)(
    'formats a fractional variance of %s without a misleading signed zero', (variance, expected) => {
      expect(variancePercent(dec(variance))).toBe(expected);
    },
  );
});
