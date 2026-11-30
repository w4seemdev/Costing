import type Decimal from 'decimal.js';
import { need } from './guard';
import { dec, sum } from './money';
import { priceOn } from './prices';
import type { DailyReport, PricePoint, ScrapLine, ShiftCosts } from './types';

interface CostBreakdown {
  material: Decimal;
  labor: Decimal;
  overhead: Decimal;
  packaging: Decimal;
  total: Decimal;
}

export interface ActualCostResult extends CostBreakdown {
  areaM2: Decimal;
  scrapM2: Decimal;
  goodAreaM2: Decimal;
  share: Decimal;
  perM2: CostBreakdown;
  downtimeCost: Decimal;
}

export function scrapAreaM2(scrap: readonly ScrapLine[], areaPerPlateM2: number): Decimal {
  return sum(scrap.map(({ qty, unit }, i) => {
    need(unit !== null, `scrap[${i}].unit`, 'plate or m2');
    const quantity = dec(qty);
    return unit === 'plate' ? quantity.times(areaPerPlateM2) : quantity;
  }));
}

export function actualCost(report: Readonly<DailyReport>, prices: readonly PricePoint[], costs: Readonly<ShiftCosts>): ActualCostResult {
  const { plates, dayTotalPlates, areaPerPlateM2, scrap, shiftMin, downtimeMin } = report;
  need(Number.isFinite(plates) && plates > 0, 'plates', 'a finite number > 0');
  need(Number.isFinite(dayTotalPlates), 'dayTotalPlates', 'a finite number');
  need(plates <= dayTotalPlates, 'plates', 'at most dayTotalPlates');
  need(Number.isFinite(shiftMin) && shiftMin > 0, 'shiftMin', 'a finite number > 0');

  const areaM2 = dec(plates).times(areaPerPlateM2);
  const scrapM2 = scrapAreaM2(scrap, areaPerPlateM2);
  const goodAreaM2 = areaM2.minus(scrapM2);
  need(goodAreaM2.isFinite() && goodAreaM2.gt(0), 'goodAreaM2', 'a finite number > 0');

  const share = dec(plates).div(dayTotalPlates);
  const material = sum(report.materials.map(({ material, kg }, i) => {
    const price = priceOn(prices, material, report.date);
    need(price !== null, `materials[${i}].material`, 'priced on report date');
    return dec(kg).times(price);
  }));
  const labor = dec(costs.crewPerShift).times(share);
  const overhead = dec(costs.overheadPerShift).times(share);
  const packaging = dec(costs.packagingPerM2).times(goodAreaM2);
  const total = sum([material, labor, overhead, packaging]);
  const downtimeCost = dec(downtimeMin).div(shiftMin).times(dec(costs.crewPerShift).plus(costs.overheadPerShift));
  const perM2 = {
    material: material.div(goodAreaM2),
    labor: labor.div(goodAreaM2),
    overhead: overhead.div(goodAreaM2),
    packaging: packaging.div(goodAreaM2),
    total: total.div(goodAreaM2),
  };

  return { areaM2, scrapM2, goodAreaM2, share, material, labor, overhead, packaging, total, perM2, downtimeCost };
}
