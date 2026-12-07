import { scrapAreaM2 } from '../../src/engine/actualCost';
import { dec } from '../../src/engine/money';
import type { DailyReport } from '../../src/engine/types';

type NumberRule = 'positive-integer' | 'positive' | 'nonnegative' | 'optional';
export type ReportNumberPath = 'plates' | 'areaPerPlateM2' | 'dayTotalPlates' | 'shiftMin' | 'downtimeMin'
  | 'declaredAreaM2' | 'declaredMaterialKgTotal' | 'salePrice' | `materials[${number}].kg` | `scrap[${number}].qty`;

export type ReportNumberDraft = Partial<Record<ReportNumberPath, string>>;
export interface NumberIssue { message: string; tone: 'error' | 'warning' }
export type ReportNumberIssues = Partial<Record<ReportNumberPath, NumberIssue>>;

type ParsedNumber = { kind: 'value'; value: number } | { kind: 'omitted' } | { kind: 'invalid'; issue: NumberIssue };

function invalid(message: string, tone: NumberIssue['tone'] = 'error'): ParsedNumber {
  return { kind: 'invalid', issue: { message, tone } };
}

export function reportNumberRule(path: ReportNumberPath): NumberRule {
  switch (path) {
    case 'plates':
    case 'dayTotalPlates':
      return 'positive-integer';
    case 'areaPerPlateM2':
    case 'shiftMin':
    case 'salePrice':
      return 'positive';
    case 'declaredAreaM2':
    case 'declaredMaterialKgTotal':
      return 'optional';
    default:
      return 'nonnegative';
  }
}

const maxInput = 1_000_000_000;
const maxFractionDigits = 6;

export function parseReportNumber(raw: string, rule: NumberRule): ParsedNumber {
  const text = raw.trim();
  if (text === '') return rule === 'optional' ? { kind: 'omitted' } : invalid('Enter a value.');
  if (text.startsWith('-')) return invalid('Remove the minus sign and enter a nonnegative number.');
  if (/^(?:NaN|Infinity)$/i.test(text)) return invalid('Enter a finite number using digits.');
  if (/\d[eE][+-]?\d/.test(text)) return invalid('Write out the number without scientific notation.');
  if (!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(text)) {
    return invalid('Use digits and a period for decimals. Separate groups of three digits with commas.');
  }

  const normalized = text.replaceAll(',', '');
  const value = Number(normalized);
  if (value > maxInput) return invalid('This value is too large. Enter one billion or less.', 'warning');
  const fraction = normalized.split('.')[1]?.replace(/0+$/, '');
  if (fraction && fraction.length > maxFractionDigits) return invalid('Use up to six decimal places.');
  if (rule === 'positive-integer' && !Number.isInteger(value)) return invalid('Enter a whole number.');
  if ((rule === 'positive' || rule === 'positive-integer') && value === 0) return invalid('Enter a value greater than zero.');
  return { kind: 'value', value };
}

export function reportFieldId(path: string): string {
  return `report-field-${path.replace(/[^\w]+/g, '-')}`;
}

function checkGoodArea(report: DailyReport, issues: ReportNumberIssues) {
  if (report.scrap.length === 0 || report.scrap.some(({ unit, qty }) => unit === null || !Number.isFinite(qty))) return;
  if (!Number.isFinite(report.plates) || !Number.isFinite(report.areaPerPlateM2)) return;

  const area = dec(report.plates).times(report.areaPerPlateM2);
  if (scrapAreaM2(report.scrap, report.areaPerPlateM2).gte(area)) {
    issues['scrap[0].qty'] = { tone: 'error', message: 'Scrap leaves no good production area. Reduce total scrap or check the production and units.' };
  }
}

export function readReportNumbers(source: DailyReport, draft: ReportNumberDraft) {
  const issues: ReportNumberIssues = {};

  function read(path: ReportNumberPath, initial: number | undefined) {
    const result = parseReportNumber(draft[path] ?? String(initial ?? ''), reportNumberRule(path));
    if (result.kind === 'invalid') issues[path] = result.issue;
    return result.kind === 'value' ? result.value : undefined;
  }

  function required(path: ReportNumberPath, initial: number) {
    return read(path, initial) ?? Number.NaN;
  }

  const { declaredAreaM2, declaredMaterialKgTotal, ...base } = source;
  const declaredArea = read('declaredAreaM2', declaredAreaM2);
  const declaredMass = read('declaredMaterialKgTotal', declaredMaterialKgTotal);
  const report: DailyReport = {
    ...base,
    plates: required('plates', source.plates),
    areaPerPlateM2: required('areaPerPlateM2', source.areaPerPlateM2),
    dayTotalPlates: required('dayTotalPlates', source.dayTotalPlates),
    shiftMin: required('shiftMin', source.shiftMin),
    downtimeMin: required('downtimeMin', source.downtimeMin),
    materials: source.materials.map((line, index) => ({ ...line, kg: required(`materials[${index}].kg`, line.kg) })),
    scrap: source.scrap.map((line, index) => ({ ...line, qty: required(`scrap[${index}].qty`, line.qty) })),
    ...(declaredArea === undefined ? {} : { declaredAreaM2: declaredArea }),
    ...(declaredMass === undefined ? {} : { declaredMaterialKgTotal: declaredMass }),
  };
  checkGoodArea(report, issues);
  return { report, issues };
}
