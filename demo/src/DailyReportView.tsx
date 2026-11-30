import { useState, type FormEvent } from 'react';
import { actualCost, scrapAreaM2 } from '../../src/engine/actualCost';
import { isIsoDate } from '../../src/engine/guard';
import { dec } from '../../src/engine/money';
import { marginAtPrice } from '../../src/engine/pricing';
import type { DailyReport } from '../../src/engine/types';
import { canEdit, canSubmit, validateReport, type Issue } from '../../src/engine/validateReport';
import { conversionVariances, materialVariances, standardQuantities, type MaterialVarianceResult } from '../../src/engine/variances';
import { costProduct } from './catalog';
import { reportProduct, sampleCosts, sampleMappings, samplePrices, sampleReport } from './data/sample';
import { money, percent, quantity } from './format';
import { NumberField, ReportFields } from './ReportFields';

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

function ValidationMessages({ issues }: { issues: Issue[] | null }) {
  return (
    <section aria-live="polite" aria-label="التحقق من التقرير">
      <h3>التحقق من التقرير</h3>
      {issues === null && <p className="notice notice-warning">راجع تاريخ التقرير والحقول المطلوبة لإتمام التحقق.</p>}
      {issues?.length === 0 && <p className="notice notice-success">بيانات التقرير صالحة.</p>}
      {issues && issues.length > 0 && (
        <ul className="issue-list">
          {issues.map(({ code, severity, path, message }, index) => (
            <li className={`notice notice-${severity}`} key={`${code}-${path}-${index}`}>
              <strong>{severity === 'error' ? 'خطأ' : 'تنبيه'}</strong> {message}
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
      <h2>مقارنة التكلفة لكل م²</h2>
      <dl className="metrics">
        <Metric label="التكلفة الفعلية" value={actual ? money(actual.perM2.total) : '—'} />
        <Metric label="التكلفة المعيارية" value={standard ? money(standard.totalCost) : '—'} />
        <Metric label="فرق التكلفة" value={difference ? money(difference) : '—'} />
        <Metric label="المساحة الصالحة (م²)" value={actual ? quantity(actual.goodAreaM2) : '—'} />
      </dl>
      {(!actual || !standard) && (
        <p className="notice notice-warning" role="status">
          {complete ? 'تعذر حساب التكلفة. راجع بيانات التقرير.' : 'أكمل الحقول المطلوبة لعرض التكلفة.'}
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
      <h2>انحرافات المواد</h2>
      {material ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="جدول انحرافات المواد">
          <table>
            <thead>
              <tr>
                {['المادة', 'معياري (كغ)', 'فعلي (كغ)', 'سعر معياري', 'سعر فعلي', 'الاستهلاك', 'فرق الكمية', 'السعر', 'الخلطة', 'المردود']
                  .map((label) => <th key={label} scope="col">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {material.rows.map((row) => (
                <tr key={row.recipeRow}>
                  <th scope="row">{reportProduct.recipe[row.recipeRow]?.name}</th>
                  <ValueCell>{quantity(row.SQ)}</ValueCell><ValueCell>{quantity(row.AQ)}</ValueCell>
                  <ValueCell>{money(row.SP)}</ValueCell><ValueCell>{money(row.AP)}</ValueCell><ValueCell>{money(row.usage)}</ValueCell>
                  <ValueCell>{row.usagePct === null ? '—' : percent(row.usagePct)}</ValueCell>
                  <ValueCell>{money(row.price)}</ValueCell><ValueCell>{money(row.mix)}</ValueCell><ValueCell>{money(row.yield)}</ValueCell>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={5}>المجموع</th>
                <ValueCell>{money(material.totals.usage)}</ValueCell><td>—</td><ValueCell>{money(material.totals.price)}</ValueCell>
                <ValueCell>{money(material.totals.mix)}</ValueCell><ValueCell>{money(material.totals.yield)}</ValueCell>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : <p>تظهر انحرافات المواد عند اكتمال حساباتها.</p>}
    </section>
  );
}

function ConversionVariancePanel({ conversion }: Pick<ReportAnalysis, 'conversion'>) {
  return (
    <section className="panel">
      <h2>انحرافات تكاليف التحويل</h2>
      {conversion ? (
        <dl className="metrics">
          <Metric label="العمالة" value={money(conversion.labor)} />
          <Metric label="المصاريف والإهلاك" value={money(conversion.overhead)} />
          <Metric label="التعبئة" value={money(conversion.packaging)} />
          <Metric label="تكلفة الهالك" value={money(conversion.scrapCost)} />
        </dl>
      ) : <p>تظهر انحرافات التحويل بعد حساب التكاليف.</p>}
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
      <h2>هامش البيع</h2>
      <NumberField label="سعر البيع لكل م²" value={salePrice} onChange={setSalePrice} />
      {margin && (
        <dl className="metrics">
          <Metric label="الهامش لكل م²" value={money(margin.margin)} />
          <Metric label="نسبة الهامش" value={percent(margin.marginPct)} />
        </dl>
      )}
      {actual && !margin && <p className="notice notice-warning" role="status">أدخل سعر بيع أكبر من صفر.</p>}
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
        <h2>التقرير اليومي</h2>
        <p>{reportProduct.label}</p>
        <ReportFields report={report} setReport={setReport} disabled={!editable} />
        <ValidationMessages issues={analysis.issues} />
        <div className="submit-row">
          <button type="submit" disabled={!canSend}>إرسال التقرير</button>
          {report.status === 'submitted' && <p role="status">تم إرسال التقرير في هذه الجلسة.</p>}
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
