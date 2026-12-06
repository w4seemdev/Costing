import type { DailyReport } from '../../src/engine/types';
import { canSubmit, reversalEntry, type Issue } from '../../src/engine/validateReport';
import type { actionBlockCopy } from './content/status';

export function resetReportExample(report: DailyReport, salePrice: number) {
  return { report: structuredClone(report), salePrice };
}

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
