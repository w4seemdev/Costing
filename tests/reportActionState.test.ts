import { describe, expect, it } from 'vitest';
import type { Issue } from '../src/engine/validateReport';
import { reportActionBlock, visibleReportIssues } from '../demo/src/reportWorkflow';

const warning: Issue = { code: 'UNMAPPED_MATERIAL', path: 'materials[0].material', message: 'Invented warning.', severity: 'warning' };
const lock: Issue = { code: 'REPORT_LOCKED', path: 'status', message: 'Invented lock.', severity: 'error' };
const price: Issue = { code: 'NO_PRICE', path: 'materials[0].material', message: 'Invented price error.', severity: 'error' };

describe('report action availability', () => {
  it.each([
    { complete: false, issues: [], hasCost: true, expected: 'incomplete' },
    { complete: true, issues: null, hasCost: false, expected: 'unverified' },
    { complete: true, issues: [warning, price], hasCost: true, expected: 'errors' },
    { complete: true, issues: [], hasCost: false, expected: 'cost-unavailable' },
    { complete: true, issues: [warning], hasCost: true, expected: null },
  ] as const)('derives the same block for submission and approval ($expected)', ({ complete, issues, hasCost, expected }) => {
    expect(reportActionBlock(complete, issues, hasCost)).toBe(expected);
  });

  it('treats approval lock as a status and preserves other findings in the approved view', () => {
    expect(visibleReportIssues('approved', [lock, warning])).toEqual([warning]);
    expect(visibleReportIssues('submitted', [lock])).toEqual([lock]);
    expect(visibleReportIssues('draft', null)).toBeNull();
  });
});
