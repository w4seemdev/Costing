import type { ActualCostResult } from '../../src/engine/actualCost';
import type { marginAtPrice } from '../../src/engine/pricing';
import type { StandardCostResult } from '../../src/engine/types';
import type { conversionVariances, MaterialVarianceResult } from '../../src/engine/variances';
import { reportProduct } from './data/sample';
import { money, percent, quantity, varianceMoney } from './format';
import { NumberInput, type NumberInputs } from './NumberInput';
import { costVariancePresentation } from './reportPresentation';
import { Alert, Card, EmptyState, ErrorState, StatCard, Table } from './ui';

interface ReportResultsProps {
  complete: boolean;
  standard: StandardCostResult | null;
  actual: ActualCostResult | null;
  material: MaterialVarianceResult | null;
  conversion: ReturnType<typeof conversionVariances> | null;
  margin: ReturnType<typeof marginAtPrice> | null;
  salePrice: number;
  numbers: NumberInputs;
}

const unavailable = '—';

function CostComparison({ complete, standard, actual }: Pick<ReportResultsProps, 'complete' | 'standard' | 'actual'>) {
  const difference = standard && actual ? actual.perM2.total.minus(standard.totalCost) : null;
  const variance = difference === null ? null : costVariancePresentation(difference);

  return (
    <Card className="report-summary">
      <h2>Actual vs. standard cost per m²</h2>
      <dl className="metrics">
        <StatCard label="Actual cost (SAR/m²)" value={actual ? money(actual.perM2.total) : unavailable} />
        <StatCard label="Standard cost (SAR/m²)" value={standard ? money(standard.totalCost) : unavailable} />
        <StatCard label="Cost difference (SAR/m²)" value={difference === null ? unavailable : varianceMoney(difference)}
          detail={variance?.detail} tone={variance?.tone ?? 'neutral'} />
        <StatCard label="Good production area (m²)" value={actual ? quantity(actual.goodAreaM2) : unavailable} />
      </dl>
      {difference !== null && <p>Figures are rounded for display.</p>}
      {(!actual || !standard) && (
        <div role="status">
          {complete ? <ErrorState heading="Cost calculation is unavailable.">Review the report validation messages.</ErrorState>
            : <EmptyState heading="Report inputs needed">Correct the highlighted report fields to calculate costs.</EmptyState>}
        </div>
      )}
    </Card>
  );
}

const materialHeaders = [
  'Material', 'Standard qty. (kg)', 'Actual qty. (kg)', 'Standard price (SAR/kg)', 'Actual price (SAR/kg)',
  'Usage variance (SAR)', 'Usage variance (%)', 'Price variance (SAR)', 'Mix variance (SAR)', 'Yield variance (SAR)',
];

function ValueCell({ children }: { children: string }) {
  return <td className="number"><bdi>{children}</bdi></td>;
}

function MaterialVarianceTable({ material }: Pick<ReportResultsProps, 'material'>) {
  return (
    <Card>
      <h2>Material variances</h2>
      <p>Positive means actual is above standard (unfavorable). Usage variance = mix variance + yield variance.</p>
      {material ? (
        <Table label="Material variance table">
          <thead>
            <tr>
              {materialHeaders.map((label, index) => <th className={index === 0 ? undefined : 'number'} key={label} scope="col">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {material.rows.map((row) => (
              <tr key={row.recipeRow}>
                <th scope="row"><bdi>{reportProduct.recipe[row.recipeRow]?.name}</bdi></th>
                <ValueCell>{quantity(row.SQ)}</ValueCell><ValueCell>{quantity(row.AQ)}</ValueCell>
                <ValueCell>{money(row.SP)}</ValueCell><ValueCell>{money(row.AP)}</ValueCell><ValueCell>{money(row.usage)}</ValueCell>
                <ValueCell>{row.usagePct === null ? unavailable : percent(row.usagePct)}</ValueCell>
                <ValueCell>{money(row.price)}</ValueCell><ValueCell>{money(row.mix)}</ValueCell><ValueCell>{money(row.yield)}</ValueCell>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>Total</th>
              <ValueCell>{money(material.totals.usage)}</ValueCell><ValueCell>{unavailable}</ValueCell>
              <ValueCell>{money(material.totals.price)}</ValueCell><ValueCell>{money(material.totals.mix)}</ValueCell>
              <ValueCell>{money(material.totals.yield)}</ValueCell>
            </tr>
          </tfoot>
        </Table>
      ) : <EmptyState heading="Actual cost needed">Material variances require a calculated actual cost.</EmptyState>}
      {material && <p>Figures are rounded for display.</p>}
    </Card>
  );
}

function ConversionVariancePanel({ conversion }: Pick<ReportResultsProps, 'conversion'>) {
  return (
    <Card>
      <h2>Conversion variances and scrap cost (SAR)</h2>
      {conversion ? (
        <dl className="metrics">
          <StatCard label="Labor variance" value={money(conversion.labor)} />
          <StatCard label="Overhead and depreciation variance" value={money(conversion.overhead)} />
          <StatCard label="Packaging variance" value={money(conversion.packaging)} />
          <StatCard label="Scrap cost" value={money(conversion.scrapCost)} />
        </dl>
      ) : <EmptyState heading="Cost figures needed">Conversion variances require both actual and standard costs.</EmptyState>}
      {conversion && <p>Scrap cost values lost production at standard cost and is shown separately from the cost difference.</p>}
    </Card>
  );
}

function MarginPanel({ actual, margin, salePrice, numbers }: Pick<ReportResultsProps, 'actual' | 'margin' | 'salePrice' | 'numbers'>) {
  return (
    <Card>
      <h2>Sales margin</h2>
      <p>Use the sale price to compare margin estimates for this report.</p>
      <NumberInput label="Sale price (SAR/m²)" path="salePrice" value={salePrice} numbers={numbers} />
      {margin && (
        <dl className="metrics">
          <StatCard label="Margin (SAR/m²)" value={money(margin.margin)} />
          <StatCard label="Margin (%)" value={percent(margin.marginPct)} />
        </dl>
      )}
      {actual && !margin && !numbers.issues.salePrice && <Alert tone="warning" role="status">Review the sale price to calculate margin.</Alert>}
      {!actual && <EmptyState heading="Actual cost needed">Sales margin requires a calculated actual cost.</EmptyState>}
    </Card>
  );
}

export function ReportResults({ complete, standard, actual, material, conversion, margin, salePrice, numbers }: ReportResultsProps) {
  return (
    <div className="report-results">
      <CostComparison complete={complete} standard={standard} actual={actual} />
      <MarginPanel actual={actual} margin={margin} salePrice={salePrice} numbers={numbers} />
      <MaterialVarianceTable material={material} />
      <ConversionVariancePanel conversion={conversion} />
    </div>
  );
}
