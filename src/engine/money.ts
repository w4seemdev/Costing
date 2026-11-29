import Decimal from 'decimal.js';

export const ZERO = new Decimal(0);

/** A blank cell counts as zero, as it does in Excel arithmetic. */
export function dec(value: number | null): Decimal {
  return new Decimal(value ?? 0);
}

export function sum(values: readonly Decimal[]): Decimal {
  return values.reduce((total, value) => total.plus(value), ZERO);
}
