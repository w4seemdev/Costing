import type { DailyReport } from '../../src/engine/types';
import { canSubmit, reversalEntry, type Issue } from '../../src/engine/validateReport';

export function resetReportExample(report: DailyReport, salePrice: number) {
  return { report: structuredClone(report), salePrice };
}

export const actionBlockCopy = {
  incomplete: 'Complete the required fields before continuing.',
  unverified: 'Review the date and report entries before continuing.',
  errors: 'Fix the validation errors before continuing.',
  'cost-unavailable': 'Check production and material entries so the actual cost can be calculated.',
} as const;

type ActionBlock = keyof typeof actionBlockCopy;

export function reportActionBlock(complete: boolean, issues: readonly Issue[] | null, hasCost: boolean): ActionBlock | null {
  if (!complete) return 'incomplete';
  if (issues === null) return 'unverified';
  if (!canSubmit(issues)) return 'errors';
  return hasCost ? null : 'cost-unavailable';
}

export function visibleReportIssues(status: DailyReport['status'], issues: Issue[] | null) {
  return status === 'approved' ? issues?.filter(({ code }) => code !== 'REPORT_LOCKED') ?? null : issues;
}

export function approveReport(report: DailyReport, blocked: ActionBlock | null): DailyReport {
  return report.status === 'submitted' && blocked === null ? { ...report, status: 'approved' } : report;
}

export function openReportReversal(report: DailyReport, existing: DailyReport | null): DailyReport | null {
  if (report.status !== 'approved') return null;
  return existing ?? reversalEntry(report, `${report.id}-reversal`);
}
