// Pure standard cost per unit, reproducing the Mix.xlsx template (M48, K60, I86-I94).
// No I/O, no mutation, decimal arithmetic throughout, no rounding.
import type Decimal from 'decimal.js';
import { ZERO, dec, sum } from './money';
import type { ConsumableLine, LaborLine, RecipeLine, StandardCostInput, StandardCostResult } from './types';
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
}

/** IFERROR(SUMPRODUCT(kg, price) / yield, 0): a blank or zero yield makes the side cost 0. */
function sideCost(recipe: readonly RecipeLine[], side: Side, yieldPerMix: number | null): Decimal {
  if (yieldPerMix === null || yieldPerMix === 0) return ZERO;
  return sum(recipe.map((line) => dec(line[side]).times(dec(line.pricePerKg)))).div(yieldPerMix);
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

  const rmCost = sideCost(input.recipe, 'faceKg', input.faceYield).plus(sideCost(input.recipe, 'backKg', input.backYield));
  const rmWithWaste = rmCost.div(dec(1).minus(input.wastePct));
  const labor = crewCostPerShift(input.labor, input.daysPerMonth).div(input.productionPerShift);
  const consumables = sum(input.consumables.map(consumableCost));
  const depreciation = dec(input.depreciationPerUnit);
  const overhead = dec(input.overheadPerUnit);
  const totalCost = sum([rmWithWaste, labor, consumables, depreciation, overhead]);
  const price = totalCost.times(dec(1).plus(input.markupPct));

  return { rmCost, rmWithWaste, labor, consumables, depreciation, overhead, totalCost, price, margin: price.minus(totalCost) };
}
