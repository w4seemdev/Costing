import Decimal from 'decimal.js';
import { scrapAreaM2 } from './actualCost';
import { dec, sum } from './money';
import { priceOn } from './prices';
import type { DailyReport, MaterialMapping, PricePoint } from './types';

export interface ValidationContext {
  prices: readonly PricePoint[];
  mappings: readonly MaterialMapping[];
  /** Pass Decimals from standardQuantities: floats can tip a value sitting on the tolerance boundary. */
  standardQty?: readonly { recipeRow: number; sq: number | Decimal }[];
  weightSpec?: { expectedKgPerM2: number };
  cementKgPerM2Range?: readonly [number, number];
}

const rules = {
  REPORT_LOCKED: ['error', 'The report is approved and locked. Create a reversal entry to make a correction.'],
  INVALID_PLATES: ['error', 'Enter valid production plate details.'],
  PLATES_EXCEED_DAY_TOTAL: ['error', 'Product plates cannot exceed the daily plate total.'],
  AREA_NOT_FROM_PLATES: ['error', 'The declared area must equal the plate count multiplied by the area per plate.'],
  NO_MATERIALS: ['error', 'Add materials to the report.'],
  NO_PRICE: ['error', 'No price is available for this material on the report date.'],
  UNMAPPED_MATERIAL: ['warning', 'Map this material to a recipe row.'],
  TOTAL_MISMATCH: ['error', 'The material quantities differ from the declared total.'],
  DOWNTIME_EXCEEDS_SHIFT: ['error', 'Downtime must fall within the shift duration.'],
  SCRAP_MISSING_UNIT: ['error', 'Choose a unit for the scrap quantity.'],
  SCRAP_MISSING_REASON: ['error', 'Enter a reason for the scrap.'],
  USAGE_OUT_OF_TOLERANCE_NO_COMMENT: ['error', 'Add a comment.'],
  USAGE_OUT_OF_TOLERANCE: ['warning', 'A comment is recorded.'],
  CEMENT_RATE_OUT_OF_RANGE: ['warning', 'Cement usage per square meter is outside the usual range.'],
  WEIGHT_OUT_OF_RANGE: ['warning', 'Weight per square meter is outside the expected range.'],
} as const;

export type IssueCode = keyof typeof rules;
type UsageIssueCode = 'USAGE_OUT_OF_TOLERANCE_NO_COMMENT' | 'USAGE_OUT_OF_TOLERANCE';

const materialListFormat = new Intl.ListFormat('en-US');

export interface Issue {
  code: IssueCode;
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

function issue(code: Exclude<IssueCode, UsageIssueCode>, path: string): Issue {
  const [severity, message] = rules[code];
  return { code, severity, path, message };
}

function usageIssue(code: UsageIssueCode, materials: readonly string[]): Issue {
  const [severity, detail] = rules[code];
  const subject = materials.length === 0 ? 'Material usage' : `Material usage for ${materialListFormat.format(materials)}`;
  return { code, severity, path: 'materials', message: `${subject} is outside tolerance. ${detail}` };
}

function invalidProductionField(report: Readonly<DailyReport>): string | undefined {
  const { plates, areaPerPlateM2, dayTotalPlates, reverses } = report;
  if (!Number.isInteger(plates) || (reverses === undefined ? plates <= 0 : plates >= 0)) return 'plates';
  if (!Number.isFinite(areaPerPlateM2) || areaPerPlateM2 <= 0) return 'areaPerPlateM2';
  if (!Number.isFinite(dayTotalPlates) || dayTotalPlates <= 0) return 'dayTotalPlates';
}

function productionIssues(report: Readonly<DailyReport>, area: Decimal): Issue[] {
  const issues: Issue[] = [];
  if (report.status === 'approved') issues.push(issue('REPORT_LOCKED', 'status'));
  const invalidField = invalidProductionField(report);
  if (invalidField !== undefined) issues.push(issue('INVALID_PLATES', invalidField));
  if (report.plates > report.dayTotalPlates) issues.push(issue('PLATES_EXCEED_DAY_TOTAL', 'plates'));
  if (report.declaredAreaM2 !== undefined && area.minus(report.declaredAreaM2).abs().gt(0.01)) {
    issues.push(issue('AREA_NOT_FROM_PLATES', 'declaredAreaM2'));
  }
  return issues;
}

function materialNames(mappings: readonly MaterialMapping[]): Set<string> {
  return new Set(mappings.flatMap(({ materials }) => materials));
}

function materialIssues(report: Readonly<DailyReport>, ctx: Readonly<ValidationContext>, totalKg: Decimal): Issue[] {
  const issues: Issue[] = [];
  const mapped = materialNames(ctx.mappings);
  if (report.materials.length === 0) issues.push(issue('NO_MATERIALS', 'materials'));
  report.materials.forEach(({ material }, i) => {
    if (priceOn(ctx.prices, material, report.date) === null) issues.push(issue('NO_PRICE', `materials[${i}].material`));
  });
  report.materials.forEach(({ material }, i) => {
    if (!mapped.has(material)) issues.push(issue('UNMAPPED_MATERIAL', `materials[${i}].material`));
  });
  if (report.declaredMaterialKgTotal !== undefined && totalKg.minus(report.declaredMaterialKgTotal).abs().gt(0.01)) {
    issues.push(issue('TOTAL_MISMATCH', 'declaredMaterialKgTotal'));
  }
  return issues;
}

function shiftIssues(report: Readonly<DailyReport>): Issue[] {
  const issues: Issue[] = [];
  if (report.downtimeMin < 0 || report.downtimeMin > report.shiftMin) {
    issues.push(issue('DOWNTIME_EXCEEDS_SHIFT', 'downtimeMin'));
  }
  report.scrap.forEach(({ unit }, i) => {
    if (unit === null) issues.push(issue('SCRAP_MISSING_UNIT', `scrap[${i}].unit`));
  });
  report.scrap.forEach(({ reason }, i) => {
    if (reason.trim() === '') issues.push(issue('SCRAP_MISSING_REASON', `scrap[${i}].reason`));
  });
  return issues;
}

function usageIssues(report: Readonly<DailyReport>, ctx: Readonly<ValidationContext>): Issue[] {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  for (const { recipeRow, sq } of ctx.standardQty ?? []) {
    const standard = new Decimal(sq);
    if (standard.lte(0)) continue;
    const mapping = ctx.mappings.find((mapping) => mapping.recipeRow === recipeRow);
    if (!mapping) continue;

    const mapped = report.materials.filter(({ material }) => mapping.materials.includes(material));
    const delta = sum(mapped.map(({ kg }) => dec(kg))).minus(standard).abs();
    const tolerance = mapping.kind === 'cement' ? 0.05 : 0.1;
    if (!delta.gt(standard.times(tolerance))) continue;
    if (mapped.some(({ comment }) => Boolean(comment?.trim()))) {
      warnings.push(usageIssue('USAGE_OUT_OF_TOLERANCE', mapping.materials));
    } else {
      errors.push(usageIssue('USAGE_OUT_OF_TOLERANCE_NO_COMMENT', mapping.materials));
    }
  }
  return [...errors, ...warnings];
}

function rateIssues(report: Readonly<DailyReport>, ctx: Readonly<ValidationContext>, area: Decimal, totalKg: Decimal): Issue[] {
  if (report.scrap.some(({ unit }) => unit === null)) return [];
  const goodArea = area.minus(scrapAreaM2(report.scrap, report.areaPerPlateM2));
  if (!goodArea.isFinite() || goodArea.lte(0)) return [];

  const issues: Issue[] = [];
  const cementMappings = ctx.mappings.filter(({ kind }) => kind === 'cement');
  if (cementMappings.length > 0) {
    const cementNames = materialNames(cementMappings);
    const cementKg = sum(report.materials.filter(({ material }) => cementNames.has(material)).map(({ kg }) => dec(kg)));
    const [min, max] = ctx.cementKgPerM2Range ?? [10, 40];
    if (cementKg.lt(goodArea.times(min)) || cementKg.gt(goodArea.times(max))) {
      issues.push(issue('CEMENT_RATE_OUT_OF_RANGE', 'materials'));
    }
  }
  if (ctx.weightSpec !== undefined) {
    const expected = goodArea.times(ctx.weightSpec.expectedKgPerM2);
    if (totalKg.minus(expected).abs().gt(expected.times(0.15))) {
      issues.push(issue('WEIGHT_OUT_OF_RANGE', 'materials'));
    }
  }
  return issues;
}

export function validateReport(report: Readonly<DailyReport>, ctx: Readonly<ValidationContext>): Issue[] {
  const area = dec(report.plates).times(report.areaPerPlateM2);
  const totalKg = sum(report.materials.map(({ kg }) => dec(kg)));
  const issues = [
    ...productionIssues(report, area),
    ...materialIssues(report, ctx, totalKg),
    ...shiftIssues(report),
  ];
  if (report.reverses === undefined) issues.push(...usageIssues(report, ctx), ...rateIssues(report, ctx, area, totalKg));
  return issues;
}

export function canSubmit(issues: readonly Issue[]): boolean {
  return issues.every(({ severity }) => severity !== 'error');
}

export function canEdit(report: Readonly<DailyReport>): boolean {
  return report.status === 'draft';
}

export function reversalEntry(report: Readonly<DailyReport>, newId: string): DailyReport {
  const { id, plates, materials, scrap, declaredAreaM2, declaredMaterialKgTotal } = report;
  return {
    ...report,
    id: newId,
    status: 'draft',
    reverses: id,
    plates: -plates,
    materials: materials.map((line) => ({ ...line, kg: -line.kg })),
    scrap: scrap.map((line) => ({ ...line, qty: -line.qty })),
    ...(declaredAreaM2 === undefined ? {} : { declaredAreaM2: -declaredAreaM2 }),
    ...(declaredMaterialKgTotal === undefined ? {} : { declaredMaterialKgTotal: -declaredMaterialKgTotal }),
  };
}
