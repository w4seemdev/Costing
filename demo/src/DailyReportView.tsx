import { useLayoutEffect, useRef, useState, type Dispatch, type FormEvent, type Ref, type SetStateAction } from 'react';
import { marginAtPrice } from '../../src/engine/pricing';
import type { DailyReport } from '../../src/engine/types';
import { canEdit } from '../../src/engine/validateReport';
import { states } from './content/states';
import { actionBlockCopy, reportStatusCopy } from './content/status';
import { reportProduct, sampleMappings, sampleReport } from './data/sample';
import { ReportFields } from './ReportFields';
import { ReportResults } from './ReportResults';
import { ReportStatus } from './ReportStatus';
import { Icon } from './Icon';
import { ReversalView } from './ReversalView';
import { Alert, Button } from './ui';
import { analyzeReport, tryCalculate, type ReportAnalysis } from './reportAnalysis';
import { reportFeedback, type ReportFeedback } from './reportFeedback';
import { parseReportNumber, readReportNumbers, reportNumberRule, type ReportNumberDraft, type ReportNumberPath } from './reportNumbers';
import { reportValidationState } from './reportValidation';
import { ReportFeedbackList } from './ReportValidationFeedback';
import { approveReport, openReportReversal, reportActionBlock, resetReportExample, visibleReportIssues } from './reportWorkflow';

function ValidationMessages({ complete, issues, actual, feedback }: Pick<ReportAnalysis, 'complete' | 'issues' | 'actual'> & {
  feedback: readonly ReportFeedback[];
}) {
  const state = reportValidationState(complete, issues);
  const count = feedback.length;
  const heading = count === 0 ? 'Report validation' : count === 1 ? '1 thing needs your attention' : `${count} things need your attention`;

  return (
    <section aria-live="polite" aria-label="Report validation">
      <h3>{heading}</h3>
      {state === 'incomplete' && <Alert tone="warning" heading={states.reportIncomplete.title}>{states.reportIncomplete.description}</Alert>}
      {state === 'unavailable' && <Alert tone="warning" heading={states.reportValidationUnavailable.title}>
        {states.reportValidationUnavailable.description}
      </Alert>}
      {state === 'valid' && (actual
        ? <Alert tone="success">The report passed validation.</Alert>
        : <Alert tone="warning" heading={states.reportCostUnavailable.title}>{states.reportCostUnavailable.description}</Alert>)}
      {count > 0 && <ReportFeedbackList feedback={feedback} />}
    </section>
  );
}

interface OriginalReportProps {
  report: DailyReport;
  setReport: Dispatch<SetStateAction<DailyReport>>;
  salePrice: number;
  numberDraft: ReportNumberDraft;
  onNumberChange: (path: ReportNumberPath, value: string) => void;
  linkedOverhead: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  hasReversal: boolean;
  onReversal: () => void;
  onReset: () => void;
}

interface ReportActionsProps {
  status: DailyReport['status'];
  blocked: ReturnType<typeof reportActionBlock>;
  hasReversal: boolean;
  onApprove: () => void;
  onReversal: () => void;
}

function ReportActions({ status, blocked, hasReversal, onApprove, onReversal }: ReportActionsProps) {
  const reason = blocked !== null && status !== 'approved' ? 'report-action-reason' : undefined;
  return (
    <div className="submit-row">
      {status === 'draft' && <Button type="submit" disabled={blocked !== null} aria-describedby={reason}>Submit report</Button>}
      {status === 'submitted' && <Button onClick={onApprove} disabled={blocked !== null} aria-describedby={reason}>Approve report</Button>}
      {status === 'approved' && <Button onClick={onReversal}>{hasReversal ? 'View reversal entry' : 'Create reversal entry'}</Button>}
      {reason && blocked !== null && <p id={reason}>{actionBlockCopy[blocked]}</p>}
    </div>
  );
}

function OriginalReport({
  report, setReport, salePrice, numberDraft, onNumberChange, linkedOverhead, headingRef, hasReversal, onReversal, onReset,
}: OriginalReportProps) {
  const entered = readReportNumbers(report, numberDraft);
  const analysis = analyzeReport(entered.report, linkedOverhead, Object.keys(entered.issues).length === 0);
  const { actual } = analysis;
  const sale = parseReportNumber(numberDraft.salePrice ?? String(salePrice), reportNumberRule('salePrice'));
  const margin = actual === null || sale.kind !== 'value' ? null : tryCalculate(() => marginAtPrice(actual.perM2.total, sale.value));
  const issues = sale.kind === 'invalid' ? { ...entered.issues, salePrice: sale.issue } : entered.issues;
  const editable = canEdit(report);
  const blocked = reportActionBlock(analysis.complete, analysis.issues, actual !== null);
  const displayedIssues = visibleReportIssues(report.status, analysis.issues);
  const feedback = reportFeedback(report, displayedIssues ?? [], issues, sampleMappings);
  const numbers = { draft: numberDraft, issues, feedback, onChange: onNumberChange };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editable && blocked === null) setReport((current) => canEdit(current) ? { ...entered.report, status: 'submitted' } : current);
  }

  return (
    <div className="daily-report">
      <div className="report-heading">
        <div className="report-heading-actions">
          <h2 id="original-report" ref={headingRef} tabIndex={-1}><bdi>{reportProduct.label}</bdi> · <bdi>{reportProduct.code}</bdi></h2>
          <Button variant="secondary" className="screen-only" onClick={() => window.print()}><Icon name="print" /> Print report</Button>
          <Button variant="danger" className="screen-only" onClick={onReset}>Reset example</Button>
        </div>
        <ReportStatus status={report.status} />
        <p className="report-workflow-copy" role="status">{reportStatusCopy[report.status]}</p>
      </div>
      <Alert>Daily report data is invented sample data, not factory data.</Alert>
      <div className="report-layout">
        <form className="panel report-form" onSubmit={submit} noValidate>
          <h2>Report inputs</h2>
          <ValidationMessages complete={analysis.complete} issues={displayedIssues} actual={actual} feedback={feedback} />
          <ReportFields report={report} setReport={setReport} disabled={!editable} feedback={feedback} numbers={numbers} />
          <ReportActions status={report.status} blocked={blocked} hasReversal={hasReversal}
            onApprove={() => setReport((current) => approveReport(current, blocked))} onReversal={onReversal} />
        </form>
        <ReportResults {...analysis} margin={margin} salePrice={salePrice} numbers={numbers} />
      </div>
    </div>
  );
}

function useReportFocus(showReversal: boolean, status: DailyReport['status']) {
  const originalHeading = useRef<HTMLHeadingElement>(null);
  const reversalView = useRef<HTMLDivElement>(null);
  const restoreOriginalFocus = useRef(false);
  const previousStatus = useRef(status);

  useLayoutEffect(() => {
    const statusChanged = previousStatus.current !== status;
    previousStatus.current = status;
    if (showReversal) {
      reversalView.current?.focus();
    } else if (restoreOriginalFocus.current || statusChanged) {
      originalHeading.current?.focus();
      restoreOriginalFocus.current = false;
    }
  }, [showReversal, status]);

  return { originalHeading, reversalView, restoreOriginalFocus };
}

const sampleSalePrice = 20;

export function DailyReportView({ linkedOverhead }: { linkedOverhead: boolean }) {
  const [report, setReport] = useState(() => structuredClone(sampleReport));
  const [salePrice, setSalePrice] = useState(sampleSalePrice);
  const [numberDraft, setNumberDraft] = useState<ReportNumberDraft>({});
  const [reversal, setReversal] = useState<DailyReport | null>(null);
  const [showReversal, setShowReversal] = useState(false);
  const { originalHeading, reversalView, restoreOriginalFocus } = useReportFocus(showReversal, report.status);

  function showReversalEntry() {
    const entry = openReportReversal(report, reversal);
    if (entry === null) return;
    setReversal(entry);
    setShowReversal(true);
  }

  function showOriginalReport() {
    restoreOriginalFocus.current = true;
    setShowReversal(false);
  }

  function resetExample() {
    const initial = resetReportExample(sampleReport, sampleSalePrice);
    setReport(initial.report);
    setSalePrice(initial.salePrice);
    setNumberDraft({});
    setReversal(null);
    if (showReversal) showOriginalReport();
  }

  if (showReversal && reversal !== null) {
    return (
      <div className="daily-report" ref={reversalView} tabIndex={-1} role="region" aria-label="Reversal entry">
        <Alert>Daily report data is invented sample data, not factory data.</Alert>
        <ReversalView report={reversal} onBack={showOriginalReport} onReset={resetExample} />
      </div>
    );
  }

  return (
    <OriginalReport report={report} setReport={setReport} salePrice={salePrice} numberDraft={numberDraft}
      onNumberChange={(path, value) => setNumberDraft((current) => ({ ...current, [path]: value }))}
      linkedOverhead={linkedOverhead} headingRef={originalHeading} hasReversal={reversal !== null}
      onReversal={showReversalEntry} onReset={resetExample} />
  );
}
