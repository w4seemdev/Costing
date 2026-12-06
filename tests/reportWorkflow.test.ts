import { describe, expect, it } from 'vitest';
import { sampleReport } from '../demo/src/data/sample';
import { approveReport, openReportReversal } from '../demo/src/reportWorkflow';

describe('approveReport', () => {
  it('approves a submitted report and preserves its original values', () => {
    const report = { ...sampleReport, status: 'submitted' } as const;

    expect(approveReport(report, null)).toEqual({ ...report, status: 'approved' });
    expect(report.status).toBe('submitted');
  });

  it.each(['draft', 'approved'] as const)('leaves a %s report unchanged', (status) => {
    const report = { ...sampleReport, status };

    expect(approveReport(report, null)).toBe(report);
  });

  it('keeps an incomplete submitted report locked from approval', () => {
    const report = { ...sampleReport, status: 'submitted' } as const;
    expect(approveReport(report, 'incomplete')).toBe(report);
  });
});

describe('openReportReversal', () => {
  it.each(['draft', 'submitted'] as const)('does not reverse a %s report', (status) => {
    expect(openReportReversal({ ...sampleReport, status }, null)).toBeNull();
  });

  it('creates a linked draft with the original ID as the basis for its ID', () => {
    const report = { ...sampleReport, status: 'approved' } as const;

    expect(openReportReversal(report, null)).toMatchObject({
      id: `${report.id}-reversal`, reverses: report.id, status: 'draft', plates: -report.plates,
    });
  });

  it('reopens the existing reversal by reference', () => {
    const report = { ...sampleReport, status: 'approved' } as const;
    const existing = openReportReversal(report, null);

    expect(existing).not.toBeNull();
    expect(openReportReversal(report, existing)).toBe(existing);
  });
});
