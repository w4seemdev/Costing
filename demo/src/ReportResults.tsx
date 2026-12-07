import type Decimal from 'decimal.js';
import type { ActualCostResult } from '../../src/engine/actualCost';
import type { marginAtPrice } from '../../src/engine/pricing';
import type { StandardCostResult } from '../../src/engine/types';
import type { conversionVariances, MaterialVarianceResult } from '../../src/engine/variances';
import { states } from './content/states';
import type { GlossaryKey } from './content/glossary';
import { varianceSignCopy } from './content/status';
import { reportProduct } from './data/sample';
import { money, percent, quantity, varianceMoney, variancePercent } from './format';
import { TermHeading, TermLabel } from './GlossaryTip';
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
        <StatCard label={<TermLabel term="actualCost">Actual cost (SAR/m²)</TermLabel>} value={actual ? money(actual.perM2.total) : unavailable} />
        <StatCard label={<TermLabel term="standardCost">Standard cost (SAR/m²)</TermLabel>} value={standard ? money(standard.totalCost) : unavailable} />
        <StatCard label={<TermLabel term="variance">Cost variance (SAR/m²)</TermLabel>} value={difference === null ? unavailable : varianceMoney(difference)}
          detail={variance?.detail} tone={variance?.tone ?? 'neutral'} />
        <StatCard label={<TermLabel term="goodArea">Good production area (m²)</TermLabel>} value={actual ? quantity(actual.goodAreaM2) : unavailable} />
      </dl>
      {difference !== null && <p>{varianceSignCopy} Figures are rounded for display.</p>}
      {(!actual || !standard) && (
        <div role="status">
          {complete ? <ErrorState heading={states.reportCostUnavailable.title}>{states.reportCostUnavailable.description}</ErrorState>
            : <EmptyState heading={states.reportIncomplete.title}>{states.reportIncomplete.description}</EmptyState>}
        </div>
      )}
    </Card>
  );
}

const materialHeaders = [
  ['Standard quantity (kg)', 'standardQuantity'], ['Actual quantity (kg)', 'actualQuantity'],
  ['Standard price (SAR/kg)', 'standardMaterialPrice'], ['Actual price (SAR/kg)', 'actualMaterialPrice'],
  ['Usage variance (SAR)', 'usageVariance'], ['Usage variance (%)', 'usageVariancePercent'],
  ['Price variance (SAR)', 'priceVariance'], ['Mix variance (SAR)', 'mixVariance'], ['Yield variance (SAR)', 'yieldVariance'],
] as const satisfies readonly (readonly [string, GlossaryKey])[];

function ValueCell({ children }: { children: string }) {
  return <td className="number"><bdi>{children}</bdi></td>;
}

function VarianceCell({ value, percentage = false }: { value: Decimal | null; percentage?: boolean }) {
  if (value === null) return <ValueCell>{unavailable}</ValueCell>;
  return (
    <td className="number">
      <bdi>{percentage ? variancePercent(value) : varianceMoney(value)}</bdi>
      <small className="variance-direction">{costVariancePresentation(value).detail}</small>
    </td>
  );
}

function MaterialVarianceTable({ material }: Pick<ReportResultsProps, 'material'>) {
  return (
    <Card>
      <h2>Material variances</h2>
      <p>{varianceSignCopy} Mix variance and yield variance add up to usage variance.</p>
      {material ? (
        <Table label="Material variance table">
          <thead>
            <tr>
              <th scope="col">Material</th>
              {materialHeaders.map(([label, term]) => <th className="number" key={term} scope="col"><TermLabel term={term}>{label}</TermLabel></th>)}
            </tr>
          </thead>
          <tbody>
            {material.rows.map((row) => (
              <tr key={row.recipeRow}>
                <th scope="row"><bdi>{reportProduct.recipe[row.recipeRow]?.name}</bdi></th>
                <ValueCell>{quantity(row.SQ)}</ValueCell><ValueCell>{quantity(row.AQ)}</ValueCell>
                <ValueCell>{money(row.SP)}</ValueCell><ValueCell>{money(row.AP)}</ValueCell><VarianceCell value={row.usage} />
                <VarianceCell value={row.usagePct} percentage />
                <VarianceCell value={row.price} /><VarianceCell value={row.mix} /><VarianceCell value={row.yield} />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={5}>Total</th>
              <VarianceCell value={material.totals.usage} /><ValueCell>{unavailable}</ValueCell>
              <VarianceCell value={material.totals.price} /><VarianceCell value={material.totals.mix} /><VarianceCell value={material.totals.yield} />
            </tr>
          </tfoot>
        </Table>
      ) : <EmptyState heading={states.reportMaterialCostsNeeded.title}>{states.reportMaterialCostsNeeded.description}</EmptyState>}
      {material && <p>Figures are rounded for display.</p>}
    </Card>
  );
}

function VarianceStat({ term, value }: { term: GlossaryKey; value: Decimal }) {
  const presentation = costVariancePresentation(value);
  return <StatCard label={<TermLabel term={term} />} value={varianceMoney(value)} detail={presentation.detail} tone={presentation.tone} />;
}

function ConversionVariancePanel({ conversion }: Pick<ReportResultsProps, 'conversion'>) {
  return (
    <Card>
      <TermHeading term="conversionVariance">Conversion variances and scrap cost (SAR)</TermHeading>
      {conversion ? (
        <dl className="metrics">
          <VarianceStat term="laborVariance" value={conversion.labor} />
          <VarianceStat term="overheadVariance" value={conversion.overhead} />
          <VarianceStat term="packagingVariance" value={conversion.packaging} />
          <StatCard label={<TermLabel term="scrapCost" />} value={money(conversion.scrapCost)} detail="Separate cost estimate" />
        </dl>
      ) : <EmptyState heading={states.reportConversionCostsNeeded.title}>{states.reportConversionCostsNeeded.description}</EmptyState>}
      {conversion && <p>Scrap cost values lost production at standard cost and is shown separately from the cost difference.</p>}
    </Card>
  );
}

function MarginPanel({ actual, margin, salePrice, numbers }: Pick<ReportResultsProps, 'actual' | 'margin' | 'salePrice' | 'numbers'>) {
  return (
    <Card>
      <h2>Sales margin</h2>
      <p>Use the sale price to compare margin estimates for this report.</p>
      <NumberInput label="Sale price (SAR/m²)" term="salePrice" path="salePrice" value={salePrice} numbers={numbers}
        helper="Enter the selling price per square meter." />
      {margin && (
        <dl className="metrics">
          <StatCard label={<TermLabel term="margin">Margin (SAR/m²)</TermLabel>} value={money(margin.margin)} />
          <StatCard label={<TermLabel term="marginPercent">Margin (%)</TermLabel>} value={percent(margin.marginPct)} />
        </dl>
      )}
      {actual && !margin && !numbers.issues.salePrice && (
        <Alert tone="warning" role="status" heading={states.reportMarginUnavailable.title}>{states.reportMarginUnavailable.description}</Alert>
      )}
      {!actual && <EmptyState heading={states.reportMarginCostNeeded.title}>{states.reportMarginCostNeeded.description}</EmptyState>}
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
