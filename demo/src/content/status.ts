import type { DailyReport } from '../../../src/engine/types';

export const reportStatusCopy = {
  draft: 'Draft: you can edit this report.',
  submitted: 'Submitted: waiting for approval. Fields are locked.',
  approved: 'Approved: locked. To correct it, create a reversal entry.',
} satisfies Record<DailyReport['status'], string>;

export const reversalStatusCopy = 'Read-only draft: return to the original report to review the approved entry.';
export const varianceSignCopy = 'A positive variance means actual is above standard (unfavorable). A negative variance means actual is below standard (favorable).';
export const catalogActionCopy = {
  print: 'Choose a product before printing a card.',
  previous: 'The first page is already open.',
  next: 'The last page is already open.',
} as const;

export const actionBlockCopy = {
  incomplete: 'Complete the required fields before continuing.',
  unverified: 'Review the date and required fields before continuing.',
  errors: 'Fix the items marked as errors before continuing.',
  'cost-unavailable': 'Check production and material entries so the actual cost can be calculated.',
} as const;
