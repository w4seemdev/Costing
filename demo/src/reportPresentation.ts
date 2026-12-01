import type Decimal from 'decimal.js';
import type { DailyReport } from '../../src/engine/types';

const reportStatuses = [
  { status: 'draft', label: 'Draft' },
  { status: 'submitted', label: 'Submitted' },
  { status: 'approved', label: 'Approved' },
] as const;

export function reportStatusSteps(status: DailyReport['status']) {
  const current = reportStatuses.findIndex((step) => step.status === status);
  return reportStatuses.map((step, index) => ({
    ...step,
    state: index < current ? 'complete' : index === current ? 'current' : 'upcoming',
  } as const));
}

export const reportSectionLabels = {
  production: 'Production',
  materials: 'Materials',
  scrap: 'Scrap',
  downtime: 'Downtime',
  status: 'Report status',
} as const;

export type ReportIssueSection = keyof typeof reportSectionLabels;

export function reportSectionId(section: ReportIssueSection): string {
  return `report-${section}`;
}

export function reportIssueSection(path: string): ReportIssueSection | undefined {
  const field = path.split(/\[|\./, 1)[0];
  switch (field) {
    case 'date':
    case 'plates':
    case 'areaPerPlateM2':
    case 'dayTotalPlates':
    case 'declaredAreaM2':
      return 'production';
    case 'materials':
    case 'declaredMaterialKgTotal':
      return 'materials';
    case 'scrap':
      return 'scrap';
    case 'shiftMin':
    case 'downtimeMin':
      return 'downtime';
    case 'status':
      return 'status';
  }
}

export function costVariancePresentation(difference: Decimal) {
  if (difference.gt(0)) return { detail: 'Unfavorable', tone: 'unfavorable', prefix: '+' } as const;
  if (difference.lt(0)) return { detail: 'Favorable', tone: 'favorable', prefix: '' } as const;
  return { detail: 'On standard', tone: 'neutral', prefix: '' } as const;
}
