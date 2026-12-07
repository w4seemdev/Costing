/// <reference lib="es2023.intl" />

import type Decimal from 'decimal.js';

type DisplayValue = Decimal | number;

const signDisplay = 'negative';
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay });
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay });
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay });
const zeroMoney = moneyFormat.format(0);
const zeroPercent = percentFormat.format(0);

function format(value: DisplayValue, formatter: Intl.NumberFormat): string {
  if (typeof value === 'number') return Number.isFinite(value) ? formatter.format(value) : '—';
  if (!value.isFinite()) return '—';
  return formatter.format(value.toString() as `${number}`);
}

export function money(value: DisplayValue): string {
  return format(value, moneyFormat);
}

export function quantity(value: DisplayValue): string {
  return format(value, quantityFormat);
}

export function percent(value: DisplayValue): string {
  return format(value, percentFormat);
}

function signedVariance(value: Decimal, formatted: string, zero: string, belowPrecision: string): string {
  if (!value.isFinite() || value.isZero()) return formatted;
  if (formatted === zero) return belowPrecision;
  return value.gt(0) ? `+${formatted}` : formatted;
}

export function varianceMoney(value: Decimal): string {
  return signedVariance(value, money(value), zeroMoney, '<0.01');
}

export function variancePercent(value: Decimal): string {
  return signedVariance(value, percent(value), zeroPercent, '<0.01%');
}
