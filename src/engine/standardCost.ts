// Pure standard cost per unit, reproducing the Mix.xlsx template (M48, K60, I86-I94).
// No I/O, no mutation, decimal arithmetic throughout, no rounding.
import type Decimal from 'decimal.js';
import { ZERO, dec, sum } from './money';
import type { ConsumableLine, LaborLine, RecipeLine, StandardCostInput, StandardCostOptions, StandardCostResult } from './types';
import { optionalNonNegative, requireFraction, requireNonNegative, requirePositive } from './validate';

type Side = 'faceKg' | 'backKg';

function validateConsumable(line: ConsumableLine, at: string): void {
  switch (line.kind) {
    case 'perPallet':
      requireNonNegative(line.price, `${at}.price`);
      requirePositive(line.unitsPerPallet, `${at}.unitsPerPallet`);
      return;
    case 'qtyTimesPrice':
      requireNonNegative(line.qty, `${at}.qty`);
      requireNonNegative(line.price, `${at}.price`);
      return;
    case 'fixed':
      requireNonNegative(line.amount, `${at}.amount`);
      return;
    default:
      throw new RangeError(`${at}.kind must be perPallet, qtyTimesPrice or fixed, got ${String((line as { kind: unknown }).kind)}`);
  }
}

function validateOptions({ linkOverhead, weightYield }: StandardCostOptions): void {
  if (linkOverhead) requireNonNegative(linkOverhead.overheadPerShift, 'options.linkOverhead.overheadPerShift');
  if (weightYield) {
    requirePositive(weightYield.thicknessMm, 'options.weightYield.thicknessMm');
    requirePositive(weightYield.densityKgM3, 'options.weightYield.densityKgM3');
  }
}

function validateInput(input: StandardCostInput): void {
  input.recipe.forEach((line) => {
    const at = `recipe[row ${line.row}]`;
    optionalNonNegative(line.faceKg, `${at}.faceKg`);
    optionalNonNegative(line.backKg, `${at}.backKg`);
    optionalNonNegative(line.pricePerKg, `${at}.pricePerKg`);
  });
  optionalNonNegative(input.faceYield, 'faceYield');
  optionalNonNegative(input.backYield, 'backYield');
  requireFraction(input.wastePct, 'wastePct');
  input.labor.forEach((line, i) => {
    requireNonNegative(line.headcount, `labor[${i}].headcount`);
    requireNonNegative(line.salary, `labor[${i}].salary`);
    optionalNonNegative(line.allowance, `labor[${i}].allowance`);
  });
  requirePositive(input.daysPerMonth, 'daysPerMonth');
  requirePositive(input.productionPerShift, 'productionPerShift');
  input.consumables.forEach((line, i) => validateConsumable(line, `consumables[${i}]`));
  requireNonNegative(input.depreciationPerUnit, 'depreciationPerUnit');
  requireNonNegative(input.overheadPerUnit, 'overheadPerUnit');
  requireNonNegative(input.markupPct, 'markupPct');
  validateOptions(input.options ?? {});
}

/** IFERROR(SUMPRODUCT(kg, price) / yield, 0): a blank or zero yield makes the side cost 0. */
function sideCost(recipe: readonly RecipeLine[], side: Side, yieldPerMix: number | null): Decimal {
  if (yieldPerMix === null || yieldPerMix === 0) return ZERO;
  return sum(recipe.map((line) => dec(line[side]).times(dec(line.pricePerKg)))).div(yieldPerMix);
}

/** Recipe kg per unit of output, over the sides that have a yield. */
function recipeKgPerUnit(input: StandardCostInput): Decimal {
  const side = (key: Side, yieldPerMix: number | null): Decimal =>
    yieldPerMix === null || yieldPerMix === 0 ? ZERO : sum(input.recipe.map((line) => dec(line[key]))).div(yieldPerMix);
  return side('faceKg', input.faceYield).plus(side('backKg', input.backYield));
}

/** Raw material cost per unit: the Excel value (M48), or that value rescaled to the product's real weight. */
function rawMaterialCost(input: StandardCostInput): Decimal {
  const excel = sideCost(input.recipe, 'faceKg', input.faceYield).plus(sideCost(input.recipe, 'backKg', input.backYield));
  const weight = input.options?.weightYield;
  if (!weight) return excel;

  const recipeKg = recipeKgPerUnit(input);
  if (recipeKg.isZero()) throw new RangeError('options.weightYield needs recipe kg and a yield on at least one side');
  const targetKg = dec(weight.thicknessMm).div(1000).times(weight.densityKgM3);
  return excel.times(targetKg).div(recipeKg);
}

function overheadCost(input: StandardCostInput): Decimal {
  const link = input.options?.linkOverhead;
  const linked = link ? dec(link.overheadPerShift).div(input.productionPerShift) : ZERO;
  return dec(input.overheadPerUnit).plus(linked);
}

/** K52..K59 = headcount * (salary + allowance) / days; K60 is their sum. Per shift. */
export function crewCostPerShift(labor: readonly LaborLine[], daysPerMonth: number): Decimal {
  return sum(labor.map((line) => dec(line.headcount).times(dec(line.salary).plus(dec(line.allowance))).div(daysPerMonth)));
}

function consumableCost(line: ConsumableLine): Decimal {
  switch (line.kind) {
    case 'perPallet':
      return dec(line.price).div(line.unitsPerPallet);
    case 'qtyTimesPrice':
      return dec(line.qty).times(dec(line.price));
    case 'fixed':
      return dec(line.amount);
  }
}

export function standardCost(input: StandardCostInput): StandardCostResult {
  validateInput(input);

  const rmCost = rawMaterialCost(input);
  const rmWithWaste = rmCost.div(dec(1).minus(input.wastePct));
  const labor = crewCostPerShift(input.labor, input.daysPerMonth).div(input.productionPerShift);
  const consumables = sum(input.consumables.map(consumableCost));
  const depreciation = dec(input.depreciationPerUnit);
  const overhead = overheadCost(input);
  const totalCost = sum([rmWithWaste, labor, consumables, depreciation, overhead]);
  const price = totalCost.times(dec(1).plus(input.markupPct));

  return { rmCost, rmWithWaste, labor, consumables, depreciation, overhead, totalCost, price, margin: price.minus(totalCost) };
}
