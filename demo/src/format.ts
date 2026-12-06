/// <reference lib="es2023.intl" />

import type Decimal from 'decimal.js';

type DisplayValue = Decimal | number;

const signDisplay = 'negative';
const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay });
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay });
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay });
const zeroMoney = moneyFormat.format(0);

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

export function varianceMoney(value: Decimal): string {
  const formatted = money(value);
  if (!value.isFinite() || value.isZero()) return formatted;
  if (formatted === zeroMoney) return '<0.01';
  return value.gt(0) ? `+${formatted}` : formatted;
}
