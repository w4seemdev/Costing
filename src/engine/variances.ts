import type Decimal from 'decimal.js';
import type { ActualCostResult } from './actualCost';
import { need } from './guard';
import { ZERO, dec, sum } from './money';
import { requirePriceOn } from './prices';
import type { ActualMaterialLine, MaterialMapping, PricePoint, RecipeLine, StandardCostResult } from './types';

export interface MaterialVarianceInput {
  recipe: readonly RecipeLine[];
  faceYield: number | null;
  backYield: number | null;
  wastePct: number;
  outputM2: Decimal | number;
  mappings: readonly MaterialMapping[];
  materials: readonly ActualMaterialLine[];
  prices: readonly PricePoint[];
  date: string;
}

interface MaterialQuantities {
  recipeRow: number;
  SQ: Decimal;
  AQ: Decimal;
  SP: Decimal;
  AP: Decimal;
}

interface VarianceTotals {
  usage: Decimal;
  price: Decimal;
  mix: Decimal;
  yield: Decimal;
}

export interface MaterialVarianceRow extends MaterialQuantities, VarianceTotals {
  usagePct: Decimal | null;
}

export interface MaterialVarianceResult {
  rows: MaterialVarianceRow[];
  totals: VarianceTotals;
}

function sideKgPerM2(kg: number | null, yieldM2: number | null): Decimal {
  if (kg === null || kg === 0 || yieldM2 === null || yieldM2 === 0) return ZERO;
  return dec(kg).div(yieldM2);
}

export function recipeRowKgPerM2(line: Readonly<RecipeLine>, faceYield: number | null, backYield: number | null): Decimal {
  return sideKgPerM2(line.faceKg, faceYield).plus(sideKgPerM2(line.backKg, backYield));
}

export function standardQuantities(
  recipe: readonly RecipeLine[], faceYield: number | null, backYield: number | null,
  wastePct: number, outputM2: Decimal | number,
): Decimal[] {
  need(wastePct >= 0 && wastePct < 1, 'wastePct', 'in [0, 1)');
  const retained = dec(1).minus(wastePct);
  return recipe.map((line) => recipeRowKgPerM2(line, faceYield, backYield).times(outputM2).div(retained));
}

function quantitiesByMapping(input: Readonly<MaterialVarianceInput>): MaterialQuantities[] {
  const { recipe, faceYield, backYield, wastePct, outputM2, mappings, materials, prices, date } = input;
  const standard = standardQuantities(recipe, faceYield, backYield, wastePct, outputM2);
  const reportLines = materials.map((line, index) => ({ line, index }));

  return mappings.map(({ recipeRow, materials: names }, i) => {
    const line = recipe[recipeRow];
    const SQ = standard[recipeRow];
    need(line !== undefined && SQ !== undefined, `mappings[${i}].recipeRow`, 'a recipe index');
    const SP = dec(line.pricePerKg);
    const mapped = reportLines.filter(({ line }) => names.includes(line.material));
    const AQ = sum(mapped.map(({ line }) => dec(line.kg)));
    const AP = AQ.isZero() ? SP : sum(mapped.map(({ line, index }) =>
      dec(line.kg).times(requirePriceOn(prices, line.material, date, `materials[${index}].material`)))).div(AQ);
    return { recipeRow, SQ, AQ, SP, AP };
  });
}

export function materialVariances(input: Readonly<MaterialVarianceInput>): MaterialVarianceResult {
  const quantities = quantitiesByMapping(input);
  const totalStandard = sum(quantities.map(({ SQ }) => SQ));
  const totalActual = sum(quantities.map(({ AQ }) => AQ));

  const rows = quantities.map((row): MaterialVarianceRow => {
    const { SQ, AQ, SP, AP } = row;
    const quantityDelta = AQ.minus(SQ);
    const standardMix = totalStandard.isZero() ? ZERO : SQ.div(totalStandard);
    const mixedQuantity = totalActual.times(standardMix);
    return {
      ...row,
      usage: quantityDelta.times(SP),
      usagePct: SQ.isZero() ? null : quantityDelta.div(SQ),
      price: AP.minus(SP).times(AQ),
      mix: AQ.minus(mixedQuantity).times(SP),
      yield: mixedQuantity.minus(SQ).times(SP),
    };
  });

  return {
    rows,
    totals: {
      usage: sum(rows.map(({ usage }) => usage)),
      price: sum(rows.map(({ price }) => price)),
      mix: sum(rows.map(({ mix }) => mix)),
      yield: sum(rows.map(({ yield: yieldVariance }) => yieldVariance)),
    },
  };
}

export function conversionVariances(actual: Readonly<ActualCostResult>, std: Readonly<StandardCostResult>) {
  const { goodAreaM2, perM2, scrapM2 } = actual;
  return {
    labor: perM2.labor.minus(std.labor).times(goodAreaM2),
    overhead: perM2.overhead.minus(std.depreciation.plus(std.overhead)).times(goodAreaM2),
    packaging: perM2.packaging.minus(std.consumables).times(goodAreaM2),
    scrapCost: scrapM2.times(std.totalCost),
  };
}
