import { Fragment, type MouseEvent, type ReactNode } from 'react';
import type { GlossaryKey } from './content/glossary';
import { GlossaryTip } from './GlossaryTip';
import type { ReportFeedback } from './reportFeedback';
import { reportFieldId } from './reportNumbers';
import { reportIssueSection, reportSectionId } from './reportPresentation';
import { Alert, FormField } from './ui';

function FeedbackTitle({ feedback }: { feedback: ReportFeedback }) {
  return <>{feedback.tone === 'error' ? 'Error' : 'Warning'} · {feedback.title}</>;
}

function FeedbackDetails({ feedback }: { feedback: ReportFeedback }) {
  const { materials, problem, fix } = feedback;
  if (!materials?.length && !problem && !fix) return null;

  return (
    <span className="report-feedback-details">
      {materials && materials.length > 0 && <span>{materials.map((name, index) => (
        <Fragment key={`${name}-${index}`}>{index > 0 && ', '}<bdi>{name}</bdi></Fragment>
      ))}</span>}
      {problem && <span>{problem}</span>}
      {fix && <span>{fix}</span>}
    </span>
  );
}

function targetId(path: string): string {
  const section = reportIssueSection(path);
  return section === path ? reportSectionId(section) : reportFieldId(path);
}

function focusTarget(event: MouseEvent<HTMLAnchorElement>, path: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(targetId(path));
  const section = reportIssueSection(path);
  const destination = target && !target.matches(':disabled') ? target
    : section === undefined ? null : document.getElementById(reportSectionId(section));
  if (!destination) return;
  event.preventDefault();
  destination.focus();
}

export function ReportFeedbackList({ feedback }: { feedback: readonly ReportFeedback[] }) {
  return (
    <ul className="issue-list">
      {feedback.map((item) => (
        <li key={item.id}>
          <Alert tone={item.tone} heading={<a href={`#${targetId(item.path)}`} onClick={(event) => focusTarget(event, item.path)}>
            <FeedbackTitle feedback={item} />
          </a>}><FeedbackDetails feedback={item} /></Alert>
        </li>
      ))}
    </ul>
  );
}

export function InlineReportFeedback({ id, feedback }: { id: string; feedback: readonly ReportFeedback[] }) {
  return (
    <span id={id} className="report-feedback-details">
      {feedback.map((item) => (
        <span className={`notice notice-${item.tone} field-feedback`} key={item.id}>
          <strong><FeedbackTitle feedback={item} /></strong>
          <FeedbackDetails feedback={item} />
        </span>
      ))}
    </span>
  );
}

interface ReportControlProps {
  id: string;
  'aria-labelledby': string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

interface ConnectedReportFieldProps {
  path: string;
  label: ReactNode;
  feedback?: readonly ReportFeedback[];
  helper?: ReactNode;
  suffix?: string | undefined;
  term?: GlossaryKey | undefined;
  className?: string;
  children: (control: ReportControlProps) => ReactNode;
}

export function ConnectedReportField({ path, label, feedback = [], helper, suffix, term, className = '', children }: ConnectedReportFieldProps) {
  const id = reportFieldId(path);
  const labelId = `${id}-label`;
  const helperId = helper === undefined ? undefined : `${id}-helper`;
  const feedbackId = feedback.length === 0 ? undefined : `${id}-feedback`;
  const control: ReportControlProps = {
    id,
    'aria-labelledby': labelId,
    'aria-describedby': [helperId, feedbackId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': feedback.some(({ input, tone }) => input || tone === 'error') || undefined,
  };

  const field = (
    <FormField className={term === undefined ? className : ''} label={<span id={labelId}>{label}</span>}
      helper={helperId && <span id={helperId}>{helper}</span>}
      feedback={feedbackId && <InlineReportFeedback id={feedbackId} feedback={feedback} />}
      {...(suffix === undefined ? {} : { suffix })}>
      {children(control)}
    </FormField>
  );

  return term === undefined ? field : (
    <div className={`report-field-with-tip ${className}`}>
      {field}
      <span className="report-field-tip"><GlossaryTip term={term} /></span>
    </div>
  );
}
