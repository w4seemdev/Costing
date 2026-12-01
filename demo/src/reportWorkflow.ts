import type { DailyReport } from '../../src/engine/types';
import { reversalEntry } from '../../src/engine/validateReport';

export function approveReport(report: DailyReport): DailyReport {
  return report.status === 'submitted' ? { ...report, status: 'approved' } : report;
}

export function openReportReversal(report: DailyReport, existing: DailyReport | null): DailyReport | null {
  if (report.status !== 'approved') return null;
  return existing ?? reversalEntry(report, `${report.id}-reversal`);
}
