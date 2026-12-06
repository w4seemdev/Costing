import type { ReactNode } from 'react';
import type { GlossaryKey } from './content/glossary';
import { feedbackForField, inputFeedback, type ReportFeedback } from './reportFeedback';
import { parseReportNumber, reportNumberRule, type ReportNumberDraft,
  type ReportNumberIssues, type ReportNumberPath } from './reportNumbers';
import { ConnectedReportField } from './ReportValidationFeedback';

export interface NumberInputs {
  draft: ReportNumberDraft;
  issues: ReportNumberIssues;
  onChange: (path: ReportNumberPath, value: string) => void;
  feedback?: readonly ReportFeedback[];
}

interface NumberInputProps {
  label: ReactNode;
  path: ReportNumberPath;
  value: number | undefined;
  numbers: NumberInputs;
  helper?: ReactNode;
  suffix?: string;
  term?: GlossaryKey;
}

export function NumberInput({ label, path, value, numbers, helper, suffix, term }: NumberInputProps) {
  const text = numbers.draft[path] ?? String(value ?? '');
  const issue = numbers.issues[path];
  const rule = reportNumberRule(path);
  const messages = feedbackForField(numbers.feedback ?? [], path);
  if (messages.length === 0 && issue) messages.push(inputFeedback(path, issue));

  function normalize() {
    const parsed = parseReportNumber(text, rule);
    const normalized = parsed.kind === 'value' ? String(parsed.value) : parsed.kind === 'omitted' ? '' : text;
    if (normalized !== text) numbers.onChange(path, normalized);
  }

  return (
    <ConnectedReportField path={path} label={label} helper={helper} suffix={suffix} term={term} feedback={messages}>
      {(control) => <input {...control} type="text" className="number" dir="ltr"
        inputMode={rule === 'positive-integer' ? 'numeric' : 'decimal'} value={text}
        onChange={(event) => numbers.onChange(path, event.currentTarget.value)} onBlur={normalize} />}
    </ConnectedReportField>
  );
}
