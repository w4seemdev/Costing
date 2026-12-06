import type { Issue, IssueCode } from '../../../src/engine/validateReport';

type ValidationField = 'status' | 'plates' | 'declaredAreaM2' | 'materials' | 'materials[].material'
  | 'declaredMaterialKgTotal' | 'downtimeMin' | 'scrap[].unit' | 'scrap[].reason';

interface ValidationCopy {
  title: string;
  problem: string;
  fix: string;
  field: ValidationField;
}

export const validationCopy = {
  REPORT_LOCKED: {
    title: 'Approved report is locked',
    problem: 'Approved production entries cannot be edited.',
    fix: 'Create a reversal entry to correct the record.',
    field: 'status',
  },
  INVALID_PLATES: {
    title: 'Check production details',
    problem: 'The plate count, area per plate, or daily plate total is invalid.',
    fix: 'Enter a positive area per plate and positive whole numbers for the plate counts.',
    field: 'plates',
  },
  PLATES_EXCEED_DAY_TOTAL: {
    title: 'Product plate count exceeds the daily total',
    problem: 'The product has more plates than the total recorded for the day.',
    fix: 'Check both plate counts and correct the one that was entered incorrectly.',
    field: 'plates',
  },
  AREA_NOT_FROM_PLATES: {
    title: 'Declared area differs from the calculated area',
    problem: 'The declared area differs from the area produced by the plates.',
    fix: 'Enter the plate count multiplied by the area per plate, or clear the optional declared area.',
    field: 'declaredAreaM2',
  },
  NO_MATERIALS: {
    title: 'Materials are missing',
    problem: 'The report has no material entries for this production run.',
    fix: 'Record the materials used and enter their quantities in kilograms.',
    field: 'materials',
  },
  NO_PRICE: {
    title: 'Material price is missing',
    problem: 'There is no recorded price for this material on the report date.',
    fix: 'Check the material name and report date. Use a material with a price for that date.',
    field: 'materials[].material',
  },
  UNMAPPED_MATERIAL: {
    title: 'Material is missing from the recipe breakdown',
    problem: 'The material has no recipe entry for comparing actual and standard usage.',
    fix: 'Check the material name against the recipe. If the name is correct, have its recipe mapping reviewed.',
    field: 'materials[].material',
  },
  TOTAL_MISMATCH: {
    title: 'Declared material total differs from the entries',
    problem: 'The material quantities do not add up to the declared total.',
    fix: 'Correct the material quantities or update the optional declared total to their sum.',
    field: 'declaredMaterialKgTotal',
  },
  DOWNTIME_EXCEEDS_SHIFT: {
    title: 'Check downtime',
    problem: 'The recorded downtime falls outside the shift duration.',
    fix: 'Enter downtime from zero up to the length of the shift.',
    field: 'downtimeMin',
  },
  SCRAP_MISSING_UNIT: {
    title: 'Scrap unit is missing',
    problem: 'The unit determines how the scrap quantity is converted to area.',
    fix: 'Choose plates or square meters to match what was recorded.',
    field: 'scrap[].unit',
  },
  SCRAP_MISSING_REASON: {
    title: 'Scrap reason is missing',
    problem: 'The scrap entry does not explain why the output was discarded.',
    fix: 'Enter a short reason for the scrap.',
    field: 'scrap[].reason',
  },
  USAGE_OUT_OF_TOLERANCE_NO_COMMENT: {
    title: 'Explain the difference in material usage',
    problem: 'The material quantity differs from the recipe by more than the allowed range.',
    fix: 'Check the quantity. If it is correct, explain the difference in the material comment.',
    field: 'materials',
  },
  USAGE_OUT_OF_TOLERANCE: {
    title: 'Review the difference in material usage',
    problem: 'The material quantity differs from the recipe by more than the allowed range, and a comment is recorded.',
    fix: 'Review the quantity and its comment before submitting or approving the report.',
    field: 'materials',
  },
  CEMENT_RATE_OUT_OF_RANGE: {
    title: 'Cement use per square meter is unusual',
    problem: 'The cement used per square meter of good output falls outside the usual range.',
    fix: 'Check the cement quantity, production area, and recorded scrap.',
    field: 'materials',
  },
  WEIGHT_OUT_OF_RANGE: {
    title: 'Material weight per square meter is unusual',
    problem: 'The material weight per square meter of good output falls outside the expected range.',
    fix: 'Check the material quantities and verify the production area and scrap.',
    field: 'materials',
  },
} as const satisfies Record<IssueCode, ValidationCopy>;

export function validationIssueField({ code, path }: Pick<Issue, 'code' | 'path'>): string {
  if (code === 'INVALID_PLATES' && (path === 'areaPerPlateM2' || path === 'dayTotalPlates')) return path;

  const field = validationCopy[code].field;
  const indexStart = field.indexOf('[]');
  if (indexStart === -1) return field;
  if (path !== field && path.replace(/\[\d+\]/, '[]') === field) return path;
  return field.slice(0, indexStart);
}
