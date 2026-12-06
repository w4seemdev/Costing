import { SourceBadge, type CatalogSource } from './AppShell';
import type { CostedProduct } from './catalog';
import { dashboardModel } from './dashboardModel';
import { BridgeChart, CompositionChart, ContributorsChart, RankingChart } from './ExecutiveCharts';
import { topContributors, varianceBridge } from './executiveModel';
import { money, percent, quantity, varianceMoney } from './format';
import { costVariancePresentation } from './reportPresentation';
import { sampleDayAnalysis, sampleMaterialName } from './reportAnalysis';
import { Alert, Button, Card, EmptyState, StatCard, Table } from './ui';

interface DashboardProps {
  products: readonly CostedProduct[];
  source: CatalogSource;
  linkedOverhead: boolean;
  onOpenProduct: (index: number) => void;
  onViewAll: () => void;
}

type Overview = ReturnType<typeof dashboardModel>;
type SampleDay = ReturnType<typeof sampleDayAnalysis>;

function ProductStats({ model, source }: { model: Overview; source: CatalogSource }) {
  const badge = <SourceBadge source={source} />;
  const lowest = model.lowest[0]?.product ?? model.highest[0]?.product;
  const highest = model.highest[0]?.product;
  const spread = model.minimum && model.maximum ? model.maximum.minus(model.minimum) : null;
  const relative = spread && model.minimum?.gt(0) ? spread.div(model.minimum) : null;
  const amount = (value: Overview['average']) => value === null ? '—' : money(value);
  return (
    <>
      <StatCard label="Products analyzed" value={quantity(model.costedCount)} detail="products"
        caption="Products with a calculated standard cost." source={badge} />
      <StatCard label="Average standard cost per m²" value={amount(model.average)} detail="SAR/m²"
        caption="Simple average across products with a cost. Each product counts equally." source={badge} />
      <StatCard label="Lowest cost product" value={amount(model.minimum)} detail="SAR/m²"
        caption={lowest ? <bdi>{lowest.label}</bdi> : 'A calculated cost is needed.'} source={badge} />
      <StatCard label="Highest cost product" value={amount(model.maximum)} detail="SAR/m²"
        caption={highest ? <bdi>{highest.label}</bdi> : 'A calculated cost is needed.'} source={badge} />
      <StatCard label="Cost spread" value={amount(spread)} detail="SAR/m²"
        caption={relative === null ? 'Highest minus lowest. The percent needs a positive lowest cost.' : `${percent(relative)} of the lowest cost.`}
        source={badge} />
    </>
  );
}

function SampleDayStat({ day }: { day: SampleDay }) {
  const actual = day.actual?.perM2.total ?? null;
  const standard = day.standard?.totalCost ?? null;
  const difference = actual && standard ? actual.minus(standard) : null;
  const direction = difference && costVariancePresentation(difference);
  return (
    <StatCard label="Sample day result" value={actual === null ? '—' : money(actual)} detail="SAR/m² actual"
      {...(direction ? { tone: direction.tone } : {})}
      caption={difference && standard ? `Standard ${money(standard)} SAR/m². ${varianceMoney(difference)} ${direction?.detail.toLowerCase()}.` : 'Open Daily Report to review the sample day.'}
      source={<SourceBadge source="sample" />} />
  );
}

function SampleDayCharts({ day }: { day: SampleDay }) {
  const { standard, actual, material, conversion } = day;
  const bridge = standard && actual && material && conversion ? varianceBridge({
    standardPerM2: standard.totalCost, actualPerM2: actual.perM2.total, goodAreaM2: actual.goodAreaM2,
    material: material.totals, conversion,
  }) : null;
  const contributors = topContributors(material?.rows.map(({ recipeRow, usage, price }) => ({
    id: recipeRow, name: sampleMaterialName(recipeRow), usage, price,
  })) ?? []);
  return <div className="executive-grid"><BridgeChart bridge={bridge} /><ContributorsChart contributors={contributors} /></div>;
}

function AtAGlance({ products, source, onOpenProduct, onViewAll }: Pick<DashboardProps, 'products' | 'source' | 'onOpenProduct' | 'onViewAll'>) {
  return (
    <Card className="at-a-glance">
      <div className="chart-heading"><h2>Products at a glance</h2><SourceBadge source={source} /></div>
      {products.length === 0 ? <EmptyState heading="No products to show">Open Standard Costs to review available product data.</EmptyState> : (
        <Table label="Products at a glance" density="compact">
          <thead>
            <tr>
              <th scope="col">Product</th><th scope="col">Category</th>
              <th scope="col" className="amount-cell">Standard cost (SAR/m²)</th>
              <th scope="col" className="amount-cell">Suggested price (SAR/m²)</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, 8).map(({ catalogIndex, product, cost }) => (
              <tr key={catalogIndex}>
                <th scope="row"><Button variant="ghost" onClick={() => onOpenProduct(catalogIndex)}
                  className="at-a-glance-product" title={product.label}><bdi>{product.label}</bdi><small><bdi>{product.code}</bdi></small></Button></th>
                <td><bdi>{product.group || 'Uncategorized'}</bdi></td>
                <td className="amount-cell"><bdi>{cost ? money(cost.totalCost) : '—'}</bdi></td>
                <td className="amount-cell"><bdi>{cost ? money(cost.price) : '—'}</bdi></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Button variant="secondary" onClick={onViewAll}>View all in Standard Costs</Button>
    </Card>
  );
}

export function Dashboard({ products, source, linkedOverhead, onOpenProduct, onViewAll }: DashboardProps) {
  const model = dashboardModel(products);
  const day = sampleDayAnalysis(linkedOverhead);
  return (
    <div className="executive-dashboard screen-stack">
      <div className="executive-intro">
        <h2>Production cost overview</h2>
        <p>Compare standard product costs and see how the invented production day performed.</p>
        <SourceBadge source={source} />
      </div>
      <dl className="metrics executive-metrics" aria-label="Key cost figures">
        <ProductStats model={model} source={source} />
        <SampleDayStat day={day} />
      </dl>
      {model.costedCount < products.length && (
        <Alert tone="warning" heading="Some product costs are unavailable">Open Standard Costs to see which products need attention.</Alert>
      )}
      <div className="executive-grid">
        <RankingChart products={products} maximum={model.maximum} source={source} onOpen={onOpenProduct} />
        <CompositionChart products={products} source={source} onOpen={onOpenProduct} />
      </div>
      <SampleDayCharts day={day} />
      <AtAGlance products={products} source={source} onOpenProduct={onOpenProduct} onViewAll={onViewAll} />
    </div>
  );
}
