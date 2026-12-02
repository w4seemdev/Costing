import type Decimal from 'decimal.js';

type DisplayValue = Decimal | number;

const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });

function format(value: DisplayValue, formatter: Intl.NumberFormat): string {
  const amount = typeof value === 'number' ? value : value.toNumber();
  return Number.isFinite(amount) ? formatter.format(amount) : '—';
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
