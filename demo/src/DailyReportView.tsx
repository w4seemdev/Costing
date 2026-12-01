import { useState, type FormEvent } from 'react';
import { actualCost, scrapAreaM2 } from '../../src/engine/actualCost';
import { isIsoDate } from '../../src/engine/guard';
import { dec } from '../../src/engine/money';
import { marginAtPrice } from '../../src/engine/pricing';
import type { DailyReport } from '../../src/engine/types';
import { canEdit, canSubmit, validateReport } from '../../src/engine/validateReport';
import { conversionVariances, materialVariances, standardQuantities, type MaterialVarianceResult } from '../../src/engine/variances';
import { costProduct } from './catalog';
import { reportProduct, sampleCosts, sampleMappings, samplePrices, sampleReport } from './data/sample';
import { money, percent, quantity } from './format';
import { NumberField, ReportFields } from './ReportFields';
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
      {state === 'incomplete' && <p className="notice notice-warning">Complete the required fields to finish validation.</p>}
      {state === 'unavailable' && <p className="notice notice-warning">Review the report date and required fields to finish validation.</p>}
      {state === 'valid' && <p className="notice notice-success">The report passed validation.</p>}
      {issues && issues.length > 0 && (
        <ul className="issue-list">
          {issues.map(({ code, severity, path, message }, index) => (
            <li className={`notice notice-${severity}`} key={`${code}-${path}-${index}`}>
              <strong>{severity === 'error' ? 'Error' : 'Warning'}</strong> {message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <dt>{label}</dt>
      <dd><bdi>{value}</bdi></dd>
    </div>
  );
}

function CostComparison({ complete, standard, actual }: Pick<ReportAnalysis, 'complete' | 'standard' | 'actual'>) {
  const difference = standard && actual ? actual.perM2.total.minus(standard.totalCost) : null;
  return (
    <section className="panel">
      <h2>Actual vs. standard cost per m²</h2>
      <dl className="metrics">
        <Metric label="Actual cost (SAR)" value={actual ? money(actual.perM2.total) : '—'} />
        <Metric label="Standard cost (SAR)" value={standard ? money(standard.totalCost) : '—'} />
        <Metric label="Cost difference (SAR)" value={difference ? money(difference) : '—'} />
        <Metric label="Good production area (m²)" value={actual ? quantity(actual.goodAreaM2) : '—'} />
      </dl>
      {(!actual || !standard) && (
        <p className="notice notice-warning" role="status">
          {complete ? 'Cost calculation is unavailable. Review the report inputs.' : 'Complete the required fields to calculate costs.'}
        </p>
      )}
    </section>
  );
}

function ValueCell({ children }: { children: string }) {
  return <td><bdi>{children}</bdi></td>;
}

function MaterialVarianceTable({ material }: { material: MaterialVarianceResult | null }) {
  return (
    <section className="panel">
      <h2>Material variances</h2>
      <p>Positive means actual is above standard (unfavorable). Usage variance = mix variance + yield variance.</p>
      {material ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Material variance table">
          <table>
            <thead>
              <tr>
                {['Material', 'Standard qty. (kg)', 'Actual qty. (kg)', 'Standard price (SAR/kg)', 'Actual price (SAR/kg)',
                  'Usage variance (SAR)', 'Usage variance (%)', 'Price variance (SAR)', 'Mix variance (SAR)', 'Yield variance (SAR)']
                  .map((label) => <th key={label} scope="col">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {material.rows.map((row) => (
                <tr key={row.recipeRow}>
                  <th scope="row"><bdi>{reportProduct.recipe[row.recipeRow]?.name}</bdi></th>
                  <ValueCell>{quantity(row.SQ)}</ValueCell><ValueCell>{quantity(row.AQ)}</ValueCell>
                  <ValueCell>{money(row.SP)}</ValueCell><ValueCell>{money(row.AP)}</ValueCell><ValueCell>{money(row.usage)}</ValueCell>
                  <ValueCell>{row.usagePct === null ? '—' : percent(row.usagePct)}</ValueCell>
                  <ValueCell>{money(row.price)}</ValueCell><ValueCell>{money(row.mix)}</ValueCell><ValueCell>{money(row.yield)}</ValueCell>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={5}>Total</th>
                <ValueCell>{money(material.totals.usage)}</ValueCell><td>—</td><ValueCell>{money(material.totals.price)}</ValueCell>
                <ValueCell>{money(material.totals.mix)}</ValueCell><ValueCell>{money(material.totals.yield)}</ValueCell>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : <p>Material variances require a calculated actual cost.</p>}
    </section>
  );
}

function ConversionVariancePanel({ conversion }: Pick<ReportAnalysis, 'conversion'>) {
  return (
    <section className="panel">
      <h2>Conversion variances (SAR)</h2>
      {conversion ? (
        <dl className="metrics">
          <Metric label="Labor" value={money(conversion.labor)} />
          <Metric label="Overhead and depreciation" value={money(conversion.overhead)} />
          <Metric label="Packaging" value={money(conversion.packaging)} />
          <Metric label="Scrap cost" value={money(conversion.scrapCost)} />
        </dl>
      ) : <p>Conversion variances require both actual and standard costs.</p>}
    </section>
  );
}

interface MarginPanelProps extends Pick<ReportAnalysis, 'actual'> {
  salePrice: number;
  setSalePrice: (value: number) => void;
}

function MarginPanel({ actual, salePrice, setSalePrice }: MarginPanelProps) {
  const margin = actual === null ? null : tryCalculate(() => marginAtPrice(actual.perM2.total, salePrice));
  return (
    <section className="panel">
      <h2>Sales margin</h2>
      <NumberField label="Sale price (SAR/m²)" value={salePrice} onChange={setSalePrice} />
      {margin && (
        <dl className="metrics">
          <Metric label="Margin (SAR/m²)" value={money(margin.margin)} />
          <Metric label="Margin (%)" value={percent(margin.marginPct)} />
        </dl>
      )}
      {actual && !margin && <p className="notice notice-warning" role="status">Enter a sale price greater than zero.</p>}
    </section>
  );
}

export function DailyReportView({ linkedOverhead }: { linkedOverhead: boolean }) {
  const [report, setReport] = useState(() => structuredClone(sampleReport));
  const [salePrice, setSalePrice] = useState(20);
  const analysis = analyzeReport(report, linkedOverhead);
  const editable = canEdit(report);
  const canSend = editable && analysis.actual !== null && analysis.issues !== null && canSubmit(analysis.issues);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) setReport((current) => ({ ...current, status: 'submitted' }));
  }

  return (
    <div className="report-layout">
      <form className="panel" onSubmit={submit} noValidate>
        <h2>Report inputs</h2>
        <Alert>Daily report data is invented sample data, not factory data.</Alert>
        <p><bdi>{reportProduct.label}</bdi></p>
        <ReportFields report={report} setReport={setReport} disabled={!editable} />
        <ValidationMessages complete={analysis.complete} issues={analysis.issues} />
        <div className="submit-row">
          <Button type="submit" disabled={!canSend}>Submit report</Button>
          {report.status === 'submitted' && <p role="status">Report submitted for this session.</p>}
        </div>
      </form>
      <div className="report-results">
        <CostComparison complete={analysis.complete} standard={analysis.standard} actual={analysis.actual} />
        <MarginPanel actual={analysis.actual} salePrice={salePrice} setSalePrice={setSalePrice} />
        <MaterialVarianceTable material={analysis.material} />
        <ConversionVariancePanel conversion={analysis.conversion} />
      </div>
    </div>
  );
}
