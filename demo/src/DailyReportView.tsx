import { useState, type FormEvent } from 'react';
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
import { Alert, Button } from './ui';
import { reportValidationState } from './reportValidation';

function tryCalculate<T>(calculate: () => T): T | null {
  try {
    return calculate();
  } catch {
    return null;
  }
}

function requiredNumbersEntered(report: DailyReport): boolean {
  return [
    report.plates, report.areaPerPlateM2, report.dayTotalPlates, report.shiftMin, report.downtimeMin,
    ...report.materials.map(({ kg }) => kg), ...report.scrap.map(({ qty }) => qty),
  ].every(Number.isFinite);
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

function analyzeReport(report: DailyReport, linkedOverhead: boolean) {
  const complete = isIsoDate(report.date) && requiredNumbersEntered(report);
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
      {state === 'incomplete' && <Alert tone="warning">Complete the required fields to finish validation.</Alert>}
      {state === 'unavailable' && <Alert tone="warning">Review the report date and required fields to finish validation.</Alert>}
      {state === 'valid' && <Alert tone="success">The report passed validation.</Alert>}
      <ReportIssueList issues={issues ?? []} />
    </section>
  );
}

export function DailyReportView({ linkedOverhead }: { linkedOverhead: boolean }) {
  const [report, setReport] = useState(() => structuredClone(sampleReport));
  const [salePrice, setSalePrice] = useState(20);
  const analysis = analyzeReport(report, linkedOverhead);
  const { actual } = analysis;
  const margin = actual === null ? null : tryCalculate(() => marginAtPrice(actual.perM2.total, salePrice));
  const editable = canEdit(report);
  const canSend = editable && actual !== null && analysis.issues !== null && canSubmit(analysis.issues);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) setReport((current) => ({ ...current, status: 'submitted' }));
  }

  return (
    <div className="daily-report">
      <div className="report-heading">
        <h2><bdi>{reportProduct.label}</bdi> · <bdi>{reportProduct.code}</bdi></h2>
        <ReportStatus status={report.status} />
      </div>
      <Alert>Daily report data is invented sample data, not factory data.</Alert>
      <div className="report-layout">
        <form className="panel report-form" onSubmit={submit} noValidate>
          <h2>Report inputs</h2>
          <ValidationMessages complete={analysis.complete} issues={analysis.issues} />
          <ReportFields report={report} setReport={setReport} disabled={!editable} issues={analysis.issues ?? []} />
          <div className="submit-row">
            <Button type="submit" disabled={!canSend}>Submit report</Button>
            {report.status === 'submitted' && <p role="status">Report submitted for this session.</p>}
          </div>
        </form>
        <ReportResults {...analysis} margin={margin} salePrice={salePrice} setSalePrice={setSalePrice} />
      </div>
    </div>
  );
}
