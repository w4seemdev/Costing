import type Decimal from 'decimal.js';
import { need } from './guard';
import { dec } from './money';

export function priceFromCost(cost: Decimal | number, markup: number) {
  need(Number.isFinite(markup) && markup >= 0, 'markup', 'a finite number >= 0');
  const price = dec(1).plus(markup).times(cost);
  return { price, margin: price.minus(cost) };
}

export function marginAtPrice(cost: Decimal | number, sale: number) {
  need(Number.isFinite(sale) && sale > 0, 'sale', 'a finite number > 0');
  const margin = dec(sale).minus(cost);
  return { margin, marginPct: margin.div(sale) };
}
