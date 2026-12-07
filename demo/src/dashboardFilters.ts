import type Decimal from 'decimal.js';
import type { CostedProduct } from './catalog';
import { searchAndSortProducts } from './catalogTable';
import { money, percent } from './format';

const categoryOrder = new Intl.Collator('en-US', { numeric: true, sensitivity: 'base' });
const pageSize = 8;

export function dashboardCategories(products: readonly CostedProduct[]): string[] {
  const groups = products.map(({ product }) => product.group.trim()).filter(Boolean);
  return [...new Set(groups)].sort(categoryOrder.compare);
}

export function filterDashboard(products: readonly CostedProduct[], query: string, category: string): CostedProduct[] {
  const selectedCategory = category.trim();
  const matchingCategory = selectedCategory === '' ? products : products.filter(({ product }) => product.group.trim() === selectedCategory);
  return searchAndSortProducts(matchingCategory, query, { column: 'product', direction: 'asc' });
}

export function paginateDashboard<Row>(rows: readonly Row[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const requested = Number.isNaN(requestedPage) ? 1 : Math.trunc(requestedPage);
  const page = Math.min(pageCount, Math.max(1, requested));
  const start = (page - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), page, pageCount };
}

function compareToAverage(totalCost: Decimal, average: Decimal): string {
  if (average.isZero()) return 'The simple average is zero.';
  const difference = totalCost.minus(average);
  if (difference.isZero()) return 'That equals the simple average.';

  const percentage = percent(difference.abs().div(average.abs()));
  const magnitude = percentage === '0.00%' ? 'less than 0.01%' : percentage;
  const direction = difference.gt(0) ? 'above' : 'below';
  return `That is ${magnitude} ${direction} the simple average.`;
}

export function dashboardInsight(
  highest: CostedProduct | undefined,
  average: Decimal | null,
): { name: string; price: string; comparison: string } | null {
  if (!highest || !highest.cost?.totalCost.isFinite() || !average?.isFinite()) return null;
  const { totalCost } = highest.cost;
  return { name: highest.product.label, price: money(totalCost), comparison: compareToAverage(totalCost, average) };
}
