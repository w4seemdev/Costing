import { isIsoDate } from '../../src/engine/guard';
import type { DailyReport, MaterialMapping } from '../../src/engine/types';
import type { Issue } from '../../src/engine/validateReport';
import { validationCopy, validationIssueField } from './content/validation';
import type { NumberIssue, ReportNumberIssues } from './reportNumbers';

export interface ReportFeedback {
  id: string;
  path: string;
  tone: 'warning' | 'error';
  title: string;
  problem?: string;
  fix?: string;
  materials?: readonly string[];
  input?: boolean;
}

const nameList = new Intl.ListFormat('en-US');

function usageMaterials(issue: Issue, mappings: readonly MaterialMapping[]): readonly string[] {
  return mappings.find(({ materials }) => materials.length > 0 &&
    issue.message.startsWith(`Material usage for ${nameList.format(materials)} is outside tolerance.`))?.materials ?? [];
}

function materialDetail(issue: Issue, report: DailyReport, mappings: readonly MaterialMapping[]) {
  const path = validationIssueField(issue);
  if (issue.code === 'USAGE_OUT_OF_TOLERANCE' || issue.code === 'USAGE_OUT_OF_TOLERANCE_NO_COMMENT') {
    const materials = usageMaterials(issue, mappings);
    const matching = report.materials.findIndex(({ material }) => materials.includes(material));
    return { path: matching < 0 ? path : `materials[${matching}].comment`, materials };
  }
  if (issue.code === 'CEMENT_RATE_OUT_OF_RANGE') {
    const materials = mappings.filter(({ kind }) => kind === 'cement').flatMap((mapping) => mapping.materials);
    const matching = report.materials.findIndex(({ material }) => materials.includes(material));
    return { path: matching < 0 ? path : `materials[${matching}].kg`, materials };
  }
  const row = /^materials\[(\d+)\]\.material$/.exec(path)?.[1];
  const material = row === undefined ? undefined : report.materials[Number(row)]?.material;
  return { path, materials: material?.trim() ? [material] : [] };
}

export function inputFeedback(path: string, issue: NumberIssue): ReportFeedback {
  return { id: path, path, tone: issue.tone, title: issue.message, input: true };
}

export function reportFeedback(
  report: DailyReport, issues: readonly Issue[], numbers: ReportNumberIssues, mappings: readonly MaterialMapping[],
): ReportFeedback[] {
  const input = Object.entries(numbers).flatMap(([path, issue]) => issue ? [inputFeedback(path, issue)] : []);
  if (!isIsoDate(report.date)) input.unshift(inputFeedback('date', { tone: 'error', message: 'Choose a report date.' }));
  const inputPaths = new Set(input.map(({ path }) => path));
  const validation = issues.flatMap((issue, index) => {
    const { title, problem, fix } = validationCopy[issue.code];
    const { path, materials } = materialDetail(issue, report, mappings);
    return inputPaths.has(path) ? [] : [{ id: `${issue.code}-${index}`, path, materials, title, problem, fix, tone: issue.severity }];
  });

  return [...input, ...validation];
}

export function feedbackForField(feedback: readonly ReportFeedback[], path: string): ReportFeedback[] {
  return feedback.filter((item) => item.path === path);
}
