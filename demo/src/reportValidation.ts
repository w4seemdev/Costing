import type { Issue } from '../../src/engine/validateReport';

export function reportValidationState(complete: boolean, issues: readonly Issue[] | null) {
  if (!complete) return 'incomplete';
  if (issues === null) return 'unavailable';
  return issues.length === 0 ? 'valid' : 'has-issues';
}
