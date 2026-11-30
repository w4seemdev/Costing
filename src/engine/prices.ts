import { isIsoDate, need } from './guard';
import type { PricePoint } from './types';

export function priceOn(prices: readonly PricePoint[], material: string, date: string): number | null {
  need(isIsoDate(date), 'date', 'in yyyy-mm-dd format');

  let latest: PricePoint | undefined;
  for (const point of prices) {
    if (point.material !== material || point.validFrom > date) continue;
    if (point.validTo !== null && point.validTo < date) continue;
    if (latest === undefined || point.validFrom > latest.validFrom) latest = point;
  }
  return latest?.pricePerKg ?? null;
}

export function requirePriceOn(prices: readonly PricePoint[], material: string, date: string, path: string): number {
  const price = priceOn(prices, material, date);
  need(price !== null, path, 'priced on report date');
  return price;
}
