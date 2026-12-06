import Decimal from 'decimal.js';
import { ZERO, dec } from '../../src/engine/money';
import type { MaterialVarianceResult, conversionVariances } from '../../src/engine/variances';
import type { CostedProduct } from './catalog';
import type { RankedProduct } from './dashboardModel';

type ProductWithCost = Omit<RankedProduct, 'widthPct'>;

function percentage(amount: Decimal, scale: Decimal): number {
  return scale.gt(0) && !amount.isZero() ? amount.times(100).div(scale).toNumber() : 0;
}

export function rankProducts(products: readonly CostedProduct[], order: 'highest' | 'lowest', limit = 10): RankedProduct[] {
  const direction = order === 'highest' ? -1 : 1;
  const ordered = products.filter((product): product is ProductWithCost =>
    product.cost !== null && product.cost.totalCost.isFinite())
    .sort((a, b) => direction * a.cost.totalCost.comparedTo(b.cost.totalCost) || a.catalogIndex - b.catalogIndex);
  const maximum = (order === 'highest' ? ordered[0] : ordered.at(-1))?.cost.totalCost ?? ZERO;

  return ordered.slice(0, Math.max(0, limit)).map((product) => ({
    ...product,
    widthPct: percentage(product.cost.totalCost, maximum),
  }));
}

export interface VarianceBridgeInput {
  standardPerM2: Decimal;
  actualPerM2: Decimal;
  goodAreaM2: Decimal;
  material: MaterialVarianceResult['totals'];
  conversion: ReturnType<typeof conversionVariances>;
}

export interface BridgeRow {
  id: string;
  label: string;
  kind: 'total' | 'change';
  value: Decimal;
  before: Decimal;
  after: Decimal;
  offsetPct: number;
  widthPct: number;
}

type BridgeStep = Omit<BridgeRow, 'offsetPct' | 'widthPct'>;

interface VarianceBridge {
  rows: BridgeRow[];
  minimum: Decimal;
  maximum: Decimal;
  scrapPerM2: Decimal;
}

const residualTolerance = dec(1e-12);

function bridgeTotal(id: 'standard' | 'actual', label: string, value: Decimal): BridgeStep {
  return { id, label, kind: 'total', value, before: ZERO, after: value };
}

function bridgeSteps({ standardPerM2, actualPerM2, material, conversion }: VarianceBridgeInput, perM2: (cost: Decimal) => Decimal): BridgeStep[] {
  const changes = [
    ['mix', 'Mix variance', material.mix],
    ['yield', 'Yield variance', material.yield],
    ['price', 'Price variance', material.price],
    ['labor', 'Labor variance', conversion.labor],
    ['overhead', 'Overhead and depreciation variance', conversion.overhead],
    ['packaging', 'Packaging variance', conversion.packaging],
  ] as const;

  const steps = [bridgeTotal('standard', 'Standard cost', standardPerM2)];
  let running = standardPerM2;
  for (const [id, label, amount] of changes) {
    const value = perM2(amount);
    const after = running.plus(value);
    steps.push({ id, label, kind: 'change', value, before: running, after });
    running = after;
  }

  const residual = actualPerM2.minus(running);
  if (residual.abs().gt(residualTolerance)) {
    steps.push({ id: 'residual', label: 'Reconciliation difference', kind: 'change', value: residual, before: running, after: actualPerM2 });
  }
  steps.push(bridgeTotal('actual', 'Actual cost', actualPerM2));
  return steps;
}

export function varianceBridge(input: VarianceBridgeInput): VarianceBridge {
  const perM2 = (cost: Decimal) => input.goodAreaM2.gt(0) ? cost.div(input.goodAreaM2) : ZERO;
  const steps = bridgeSteps(input, perM2);
  const points = steps.flatMap(({ before, after }) => [before, after]);
  const minimum = Decimal.min(...points);
  const maximum = Decimal.max(...points);
  const scale = maximum.minus(minimum);
  const rows = steps.map((step): BridgeRow => ({
    ...step,
    offsetPct: percentage(Decimal.min(step.before, step.after).minus(minimum), scale),
    widthPct: percentage(step.after.minus(step.before).abs(), scale),
  }));

  return { rows, minimum, maximum, scrapPerM2: perM2(input.conversion.scrapCost) };
}

interface MaterialContribution {
  id: number;
  name: string;
  usage: Decimal;
  price: Decimal;
}

interface RankedContribution {
  id: number;
  name: string;
  value: Decimal;
  widthPct: number;
}

export function topContributors(items: readonly MaterialContribution[], limit = 5): RankedContribution[] {
  const ordered = items.map(({ id, name, usage, price }) => ({ id, name, value: usage.plus(price) }))
    .filter(({ value }) => value.isFinite())
    .sort((a, b) => b.value.abs().comparedTo(a.value.abs()));
  const largest = ordered[0]?.value.abs() ?? ZERO;

  return ordered.slice(0, Math.max(0, limit)).map((item) => ({
    ...item,
    widthPct: percentage(item.value.abs(), largest),
  }));
}
