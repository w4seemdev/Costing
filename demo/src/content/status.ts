import type { DailyReport } from '../../../src/engine/types';

export const reportStatusCopy = {
  draft: 'Draft: you can edit this report.',
  submitted: 'Submitted: waiting for approval. Fields are locked.',
  approved: 'Approved: locked. To correct it, create a reversal entry.',
} satisfies Record<DailyReport['status'], string>;

export const reversalStatusCopy = 'Read-only draft: return to the original report to review the approved entry.';

export const actionBlockCopy = {
  incomplete: 'Complete the required fields before continuing.',
  unverified: 'Review the date and required fields before continuing.',
  errors: 'Fix the items marked as errors before continuing.',
  'cost-unavailable': 'Check production and material entries so the actual cost can be calculated.',
} as const;
