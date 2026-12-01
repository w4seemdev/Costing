import { describe, expect, it } from 'vitest';
import { dec } from '../src/engine/money';
import { marginAtPrice, priceFromCost } from '../src/engine/pricing';

describe('priceFromCost', () => {
  it('applies markup to the cost', () => {
    const result = priceFromCost(17, 0.2);

    expect(result.price.toNumber()).toBe(20.4);
    expect(result.margin.toNumber()).toBe(3.4);
  });

  it('accepts a Decimal cost with zero markup', () => {
    const result = priceFromCost(dec(17.25), 0);

    expect(result.price.toNumber()).toBe(17.25);
    expect(result.margin.toNumber()).toBe(0);
  });

  it.each([-0.2, Infinity])('rejects an invalid markup of %s', (markup) => {
    const run = () => priceFromCost(17, markup);

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^markup must be a finite number >= 0$/);
  });
});

describe('marginAtPrice', () => {
  it('calculates the margin as a fraction of sale price', () => {
    const result = marginAtPrice(17, 20);

    expect(result.margin.toNumber()).toBe(3);
    expect(result.marginPct.toNumber()).toBe(0.15);
  });

  it('accepts a Decimal cost and reports a loss below cost', () => {
    const result = marginAtPrice(dec(17), 10);

    expect(result.margin.toNumber()).toBe(-7);
    expect(result.marginPct.toNumber()).toBe(-0.7);
  });

  it.each([0, -1, Infinity])('rejects an invalid sale price of %s', (sale) => {
    const run = () => marginAtPrice(17, sale);

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^sale must be a finite number > 0$/);
  });
});
