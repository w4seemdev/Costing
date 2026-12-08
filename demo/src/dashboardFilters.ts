import type { CostedProduct } from './catalog';
import { searchAndSortProducts } from './catalogTable';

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
