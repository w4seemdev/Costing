import { describe, expect, it } from 'vitest';
import { reportValidationState } from '../demo/src/reportValidation';
import type { Issue } from '../src/engine/validateReport';

const issues: readonly Issue[] = [
  { code: 'SCRAP_MISSING_REASON', severity: 'error', path: 'scrap[0].reason', message: 'Enter a scrap reason.' },
];

describe('reportValidationState', () => {
  it.each([
    { condition: 'validation is unavailable', result: null },
    { condition: 'validation found no issues', result: [] },
    { condition: 'validation found issues', result: issues },
  ])('shows the incomplete warning when $condition', ({ result }) => {
    expect(reportValidationState(false, result)).toBe('incomplete');
  });

  it('reports successful validation when the complete report has no issues', () => {
    expect(reportValidationState(true, [])).toBe('valid');
  });

  it('reports unavailable validation when the complete report could not be checked', () => {
    expect(reportValidationState(true, null)).toBe('unavailable');
  });

  it('leaves the issues as the feedback when the complete report has issues', () => {
    expect(reportValidationState(true, issues)).toBe('has-issues');
  });
});
