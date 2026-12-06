import { useLayoutEffect, useRef, useState, type Dispatch, type FormEvent, type Ref, type SetStateAction } from 'react';
import { actualCost, scrapAreaM2 } from '../../src/engine/actualCost';
import { isIsoDate } from '../../src/engine/guard';
import { dec } from '../../src/engine/money';
import { marginAtPrice } from '../../src/engine/pricing';
import type { DailyReport } from '../../src/engine/types';
import { canEdit, canSubmit, validateReport } from '../../src/engine/validateReport';
import { conversionVariances, materialVariances, standardQuantities } from '../../src/engine/variances';
import { costProduct } from './catalog';
import { reportProduct, sampleCosts, sampleMappings, samplePrices, sampleReport } from './data/sample';
import { ReportFields, ReportIssueList } from './ReportFields';
import { ReportResults } from './ReportResults';
import { ReportStatus } from './ReportStatus';
import { ReversalView } from './ReversalView';
import { Alert, Button } from './ui';
import { parseReportNumber, readReportNumbers, reportNumberRule, type ReportNumberDraft, type ReportNumberPath } from './reportNumbers';
import { reportValidationState } from './reportValidation';
import { approveReport, openReportReversal, resetReportExample } from './reportWorkflow';

function tryCalculate<T>(calculate: () => T): T | null {
  try {
    return calculate();
  } catch {
    return null;
  }
}

function reportStandardQuantities(report: DailyReport) {
  if (report.scrap.some(({ unit }) => unit === null)) return null;
  const goodArea = dec(report.plates).times(report.areaPerPlateM2)
    .minus(scrapAreaM2(report.scrap, report.areaPerPlateM2));
  if (!goodArea.isFinite() || goodArea.lte(0)) return null;

  const { recipe, faceYield, backYield, wastePct } = reportProduct;
  return standardQuantities(recipe, faceYield, backYield, wastePct, goodArea)
    .map((sq, recipeRow) => ({ recipeRow, sq: sq.toNumber() }));
}

function analyzeReport(report: DailyReport, linkedOverhead: boolean, validNumbers: boolean) {
  const complete = isIsoDate(report.date) && validNumbers;
  const standard = tryCalculate(() => costProduct(reportProduct, linkedOverhead));
  const standardQty = tryCalculate(() => reportStandardQuantities(report));
  const issues = tryCalculate(() => validateReport(report, {
    prices: samplePrices,
    mappings: sampleMappings,
    ...(standardQty === null ? {} : { standardQty }),
  }));

  const actual = complete && report.reverses === undefined
    ? tryCalculate(() => actualCost(report, samplePrices, sampleCosts))
    : null;
  const { recipe, faceYield, backYield, wastePct } = reportProduct;
  const material = actual === null ? null : tryCalculate(() => materialVariances({
    recipe, faceYield, backYield, wastePct, outputM2: actual.goodAreaM2,
    mappings: sampleMappings, materials: report.materials, prices: samplePrices, date: report.date,
  }));
  const conversion = actual === null || standard === null
    ? null
    : tryCalculate(() => conversionVariances(actual, standard));

  return { complete, standard, issues, actual, material, conversion };
}

type ReportAnalysis = ReturnType<typeof analyzeReport>;

function ValidationMessages({ complete, issues }: Pick<ReportAnalysis, 'complete' | 'issues'>) {
  const state = reportValidationState(complete, issues);

  return (
    <section aria-live="polite" aria-label="Report validation">
      <h3>Report validation</h3>
      {state === 'incomplete' && <Alert tone="warning">Check the highlighted report fields to finish validation.</Alert>}
      {state === 'unavailable' && <Alert tone="warning">Review the report date and required fields to finish validation.</Alert>}
      {state === 'valid' && <Alert tone="success">The report passed validation.</Alert>}
      <ReportIssueList issues={issues ?? []} />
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

function OriginalReport({
  report, setReport, salePrice, numberDraft, onNumberChange, linkedOverhead, headingRef, hasReversal, onReversal, onReset,
}: OriginalReportProps) {
  const entered = readReportNumbers(report, numberDraft);
  const analysis = analyzeReport(entered.report, linkedOverhead, Object.keys(entered.issues).length === 0);
  const { actual } = analysis;
  const sale = parseReportNumber(numberDraft.salePrice ?? String(salePrice), reportNumberRule('salePrice'));
  const margin = actual === null || sale.kind !== 'value' ? null : tryCalculate(() => marginAtPrice(actual.perM2.total, sale.value));
  const issues = sale.kind === 'invalid' ? { ...entered.issues, salePrice: sale.issue } : entered.issues;
  const numbers = { draft: numberDraft, issues, onChange: onNumberChange };
  const editable = canEdit(report);
  const canSend = editable && actual !== null && analysis.issues !== null && canSubmit(analysis.issues);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) setReport((current) => canEdit(current) ? { ...entered.report, status: 'submitted' } : current);
  }

  return (
    <div className="daily-report">
      <div className="report-heading">
        <div className="report-heading-actions">
          <h2 id="original-report" ref={headingRef} tabIndex={-1}><bdi>{reportProduct.label}</bdi> · <bdi>{reportProduct.code}</bdi></h2>
          <Button variant="secondary" onClick={onReset}>Reset example</Button>
        </div>
        <ReportStatus status={report.status} />
      </div>
      <Alert>Daily report data is invented sample data, not factory data.</Alert>
      <div className="report-layout">
        <form className="panel report-form" onSubmit={submit} noValidate>
          <h2>Report inputs</h2>
          <ValidationMessages complete={analysis.complete} issues={analysis.issues} />
          <ReportFields report={report} setReport={setReport} disabled={!editable} issues={analysis.issues ?? []} numbers={numbers} />
          <div className="submit-row">
            {editable && <Button type="submit" disabled={!canSend}>Submit report</Button>}
            {report.status === 'submitted' && <Button onClick={() => setReport(approveReport)}>Approve report</Button>}
            {report.status === 'approved' && (
              <Button onClick={onReversal}>{hasReversal ? 'View reversal entry' : 'Create reversal entry'}</Button>
            )}
            {report.status === 'submitted' && <p role="status">Report submitted for this session.</p>}
            {report.status === 'approved' && <p role="status">Report approved for this session.</p>}
          </div>
        </form>
        <ReportResults {...analysis} margin={margin} salePrice={salePrice} numbers={numbers} />
      </div>
    </div>
  );
}

function useReportFocus(showReversal: boolean) {
  const originalHeading = useRef<HTMLHeadingElement>(null);
  const reversalView = useRef<HTMLDivElement>(null);
  const restoreOriginalFocus = useRef(false);

  useLayoutEffect(() => {
    if (showReversal) {
      reversalView.current?.focus();
    } else if (restoreOriginalFocus.current) {
      originalHeading.current?.focus();
      restoreOriginalFocus.current = false;
    }
  }, [showReversal]);

  return { originalHeading, reversalView, restoreOriginalFocus };
}

const sampleSalePrice = 20;

export function DailyReportView({ linkedOverhead }: { linkedOverhead: boolean }) {
  const [report, setReport] = useState(() => structuredClone(sampleReport));
  const [salePrice, setSalePrice] = useState(sampleSalePrice);
  const [numberDraft, setNumberDraft] = useState<ReportNumberDraft>({});
  const [reversal, setReversal] = useState<DailyReport | null>(null);
  const [showReversal, setShowReversal] = useState(false);
  const { originalHeading, reversalView, restoreOriginalFocus } = useReportFocus(showReversal);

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
