import type { ReactNode } from 'react';
import { parseReportNumber, reportFieldId, reportNumberRule, type NumberIssue, type ReportNumberDraft,
  type ReportNumberIssues, type ReportNumberPath } from './reportNumbers';
import { FormField } from './ui';

export interface NumberInputs {
  draft: ReportNumberDraft;
  issues: ReportNumberIssues;
  onChange: (path: ReportNumberPath, value: string) => void;
}

interface NumberInputProps {
  label: ReactNode;
  path: ReportNumberPath;
  value: number | undefined;
  numbers: NumberInputs;
  helper?: ReactNode;
  suffix?: string;
}

export function FieldFeedback({ id, issue }: { id: string; issue: NumberIssue }) {
  return <span id={id} className={`notice notice-${issue.tone} field-feedback`}>{issue.message}</span>;
}

export function NumberInput({ label, path, value, numbers, helper, suffix }: NumberInputProps) {
  const id = reportFieldId(path);
  const text = numbers.draft[path] ?? String(value ?? '');
  const issue = numbers.issues[path];
  const rule = reportNumberRule(path);
  const description = [helper === undefined ? '' : `${id}-helper`, issue ? `${id}-feedback` : ''].filter(Boolean).join(' ');

  function normalize() {
    const parsed = parseReportNumber(text, rule);
    const normalized = parsed.kind === 'value' ? String(parsed.value) : parsed.kind === 'omitted' ? '' : text;
    if (normalized !== text) numbers.onChange(path, normalized);
  }

  return (
    <FormField label={<span id={`${id}-label`}>{label}</span>}
      helper={helper === undefined ? undefined : <span id={`${id}-helper`}>{helper}</span>}
      feedback={issue && <FieldFeedback id={`${id}-feedback`} issue={issue} />}
      {...(suffix === undefined ? {} : { suffix })}>
      <input
        id={id}
        type="text"
        className="number"
        dir="ltr"
        inputMode={rule === 'positive-integer' ? 'numeric' : 'decimal'}
        value={text}
        aria-labelledby={`${id}-label`}
        aria-invalid={issue !== undefined || undefined}
        aria-describedby={description || undefined}
        onChange={(event) => numbers.onChange(path, event.currentTarget.value)}
        onBlur={normalize}
      />
    </FormField>
  );
}
