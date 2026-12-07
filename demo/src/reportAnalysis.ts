import { actualCost, scrapAreaM2 } from '../../src/engine/actualCost';
import { isIsoDate } from '../../src/engine/guard';
import { dec } from '../../src/engine/money';
import type { DailyReport } from '../../src/engine/types';
import { validateReport } from '../../src/engine/validateReport';
import { conversionVariances, materialVariances, standardQuantities } from '../../src/engine/variances';
import { costProduct } from './catalog';
import { reportProduct, sampleCosts, sampleMappings, samplePrices, sampleReport } from './data/sample';
import { readReportNumbers } from './reportNumbers';

export function tryCalculate<T>(calculate: () => T): T | null {
  try {
    return calculate();
  } catch {
    return null;
  }
}

function reportStandardQuantities(report: DailyReport) {
  if (report.scrap.some(({ unit }) => unit === null)) return null;
  const goodArea = dec(report.plates).times(report.areaPerPlateM2)
    .minus(scrapAreaM2(report.scrap, report.areaPerPlateM2));
  if (!goodArea.isFinite() || goodArea.lte(0)) return null;

  const { recipe, faceYield, backYield, wastePct } = reportProduct;
  return standardQuantities(recipe, faceYield, backYield, wastePct, goodArea)
    .map((sq, recipeRow) => ({ recipeRow, sq: sq.toNumber() }));
}

export function analyzeReport(report: DailyReport, linkedOverhead: boolean, validNumbers: boolean) {
  const complete = isIsoDate(report.date) && validNumbers;
  const standard = tryCalculate(() => costProduct(reportProduct, linkedOverhead));
  const standardQty = tryCalculate(() => reportStandardQuantities(report));
  const issues = tryCalculate(() => validateReport(report, {
    prices: samplePrices,
    mappings: sampleMappings,
    ...(standardQty === null ? {} : { standardQty }),
  }));

  const actual = complete && report.reverses === undefined
    ? tryCalculate(() => actualCost(report, samplePrices, sampleCosts))
    : null;
  const { recipe, faceYield, backYield, wastePct } = reportProduct;
  const material = actual === null ? null : tryCalculate(() => materialVariances({
    recipe, faceYield, backYield, wastePct, outputM2: actual.goodAreaM2,
    mappings: sampleMappings, materials: report.materials, prices: samplePrices, date: report.date,
  }));
  const conversion = actual === null || standard === null
    ? null
    : tryCalculate(() => conversionVariances(actual, standard));

  return { complete, standard, issues, actual, material, conversion };
}

export type ReportAnalysis = ReturnType<typeof analyzeReport>;

export function sampleDayAnalysis(linkedOverhead: boolean): ReportAnalysis {
  const entered = readReportNumbers(sampleReport, {});
  return analyzeReport(entered.report, linkedOverhead, Object.keys(entered.issues).length === 0);
}

export function sampleMaterialName(recipeRow: number): string {
  return reportProduct.recipe[recipeRow]?.name ?? 'Unnamed material';
}
