import type Decimal from 'decimal.js';
import { ZERO, sum } from '../../src/engine/money';
import type { StandardCostResult } from '../../src/engine/types';
import type { CostedProduct } from './catalog';

export interface RankedProduct extends CostedProduct {
  cost: StandardCostResult;
  widthPct: number;
}

export interface CostSegment {
  id: 'material' | 'labor' | 'consumables' | 'depreciation' | 'overhead';
  label: string;
  amount: Decimal;
  share: Decimal;
  widthPct: number;
}

interface DashboardModel {
  average: Decimal | null;
  minimum: Decimal | null;
  maximum: Decimal | null;
  costedCount: number;
  highest: RankedProduct[];
  lowest: RankedProduct[];
  segments: CostSegment[];
}

type ProductWithCost = Omit<RankedProduct, 'widthPct'>;

const components = [
  { id: 'material', field: 'rmWithWaste', label: 'Materials with waste' },
  { id: 'labor', field: 'labor', label: 'Labor' },
  { id: 'consumables', field: 'consumables', label: 'Consumables' },
  { id: 'depreciation', field: 'depreciation', label: 'Depreciation' },
  { id: 'overhead', field: 'overhead', label: 'Overhead' },
] as const;

function percentage(amount: Decimal, whole: Decimal): number {
  return whole.gt(0) ? amount.times(100).div(whole).toNumber() : 0;
}

export function costComposition(costs: readonly StandardCostResult[]): CostSegment[] {
  if (costs.length === 0) return [];

  const segments = components.map(({ id, label, field }) => ({
    id,
    label,
    amount: sum(costs.map((cost) => cost[field])).div(costs.length),
  }));
  const total = sum(segments.map(({ amount }) => amount));
  return segments.map((segment) => ({
    ...segment,
    share: total.gt(0) ? segment.amount.div(total) : ZERO,
    widthPct: percentage(segment.amount, total),
  }));
}

export function dashboardModel(products: readonly CostedProduct[]): DashboardModel {
  const ascending = products.filter((product): product is ProductWithCost => product.cost !== null)
    .sort((a, b) => a.cost.totalCost.comparedTo(b.cost.totalCost) || a.catalogIndex - b.catalogIndex);
  const costs = ascending.map(({ cost }) => cost);
  const costedCount = costs.length;
  const minimum = costs[0]?.totalCost ?? null;
  const maximum = costs.at(-1)?.totalCost ?? null;
  const average = costedCount === 0 ? null : sum(costs.map(({ totalCost }) => totalCost)).div(costedCount);

  const groupSize = costedCount < 2 ? 0 : Math.min(3, Math.max(1, Math.floor((costedCount - 1) / 2)));
  const withWidth = (product: ProductWithCost): RankedProduct => ({
    ...product,
    widthPct: percentage(product.cost.totalCost, maximum ?? ZERO),
  });
  const lowest = ascending.slice(0, groupSize).map(withWidth);
  const highest = ascending.slice(groupSize)
    .sort((a, b) => b.cost.totalCost.comparedTo(a.cost.totalCost) || a.catalogIndex - b.catalogIndex)
    .slice(0, Math.max(1, groupSize)).map(withWidth);

  return { average, minimum, maximum, costedCount, highest, lowest, segments: costComposition(costs) };
}
