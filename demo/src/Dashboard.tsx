import { useMemo, useRef, useState } from 'react';
import { SourceBadge, type CatalogSource } from './AppShell';
import type { CostedProduct } from './catalog';
import { catalogActionCopy } from './content/status';
import { states } from './content/states';
import { dashboardModel } from './dashboardModel';
import { dashboardCategories, dashboardInsight, filterDashboard, paginateDashboard } from './dashboardFilters';
import { BridgeChart, CompositionChart, ContributorsChart, RankingChart } from './ExecutiveCharts';
import { topContributors, varianceBridge } from './executiveModel';
import { money, percent, quantity, varianceMoney } from './format';
import { TermLabel } from './GlossaryTip';
import { costVariancePresentation } from './reportPresentation';
import { sampleDayAnalysis, sampleMaterialName } from './reportAnalysis';
import { Alert, Button, Card, EmptyState, FormField, SearchInput, Select, StatCard, Table } from './ui';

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
      <StatCard label={<TermLabel term="productsAnalyzed" />} value={quantity(model.costedCount)} detail="products"
        caption="Products with a calculated standard cost." source={badge} />
      <StatCard label={<TermLabel term="averageStandardCost">Average standard cost per m²</TermLabel>} value={amount(model.average)} detail="SAR/m²"
        caption="Simple average across products with a cost. Each product counts equally." source={badge} />
      <StatCard label={<TermLabel term="lowestCostProduct" />} value={amount(model.minimum)} detail="SAR/m²"
        caption={lowest ? <bdi>{lowest.label}</bdi> : 'A calculated cost is needed.'} source={badge} />
      <StatCard label={<TermLabel term="highestCostProduct" />} value={amount(model.maximum)} detail="SAR/m²"
        caption={highest ? <bdi>{highest.label}</bdi> : 'A calculated cost is needed.'} source={badge} />
      <StatCard label={<TermLabel term="costSpread" />} value={amount(spread)} detail="SAR/m²"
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
    <StatCard label={<TermLabel term="sampleDayResult" />} value={actual === null ? '—' : money(actual)} detail="SAR/m² actual"
      {...(direction ? { tone: direction.tone } : {})}
      caption={difference && standard && direction ? `Standard ${money(standard)} SAR/m². ${varianceMoney(difference)} ${direction.detail.toLowerCase()}.` : 'Open Daily Report to review the sample day.'}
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

function DashboardPagination({ page, pageCount, setPage }: { page: number; pageCount: number; setPage: (page: number) => void }) {
  const status = useRef<HTMLSpanElement>(null);
  if (pageCount <= 1) return null;

  function moveTo(next: number) {
    if (next === 1 || next === pageCount) status.current?.focus();
    setPage(next);
  }

  return (
    <div className="catalog-pagination" aria-label="Product table pages">
      <Button variant="secondary" onClick={() => moveTo(page - 1)} disabled={page === 1}
        title={page === 1 ? catalogActionCopy.previous : undefined} aria-describedby="dashboard-page-status">Previous page</Button>
      <span ref={status} role="status" tabIndex={-1} id="dashboard-page-status">Page {quantity(page)} of {quantity(pageCount)}</span>
      <Button variant="secondary" onClick={() => moveTo(page + 1)} disabled={page === pageCount}
        title={page === pageCount ? catalogActionCopy.next : undefined} aria-describedby="dashboard-page-status">Next page</Button>
    </div>
  );
}

function AtAGlance({ products, source, onOpenProduct, onViewAll, hasFilters }: Pick<DashboardProps,
  'products' | 'source' | 'onOpenProduct' | 'onViewAll'> & { hasFilters: boolean }) {
  const [page, setPage] = useState(1);
  const batch = paginateDashboard(products, page);
  const empty = hasFilters ? states.dashboardFilterEmpty : states.catalogEmpty;
  return (
    <Card className="at-a-glance">
      <div className="chart-heading"><h2>Products at a glance</h2><SourceBadge source={source} /></div>
      {products.length === 0 ? <EmptyState heading={empty.title}>{empty.description}</EmptyState> : (
        <Table label="Products at a glance" density="compact">
          <thead>
            <tr>
              <th scope="col">Product</th><th scope="col">Category</th>
              <th scope="col" className="amount-cell"><TermLabel term="standardCost">Standard cost (SAR/m²)</TermLabel></th>
              <th scope="col" className="amount-cell"><TermLabel term="suggestedPrice">Suggested price (SAR/m²)</TermLabel></th>
            </tr>
          </thead>
          <tbody>
            {batch.rows.map(({ catalogIndex, product, cost }) => (
              <tr key={catalogIndex}>
                <th scope="row"><Button variant="ghost" onClick={() => onOpenProduct(catalogIndex)}
                  className="at-a-glance-product" title={product.label}><bdi>{product.label}</bdi><small><bdi>{product.code}</bdi></small></Button></th>
                <td><bdi>{product.group.trim() || 'Uncategorized'}</bdi></td>
                <td className="amount-cell"><bdi>{cost ? money(cost.totalCost) : '—'}</bdi></td>
                <td className="amount-cell"><bdi>{cost ? money(cost.price) : '—'}</bdi></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <DashboardPagination page={batch.page} pageCount={batch.pageCount} setPage={setPage} />
      <Button variant="secondary" onClick={onViewAll}>View all in Standard Costs</Button>
    </Card>
  );
}

interface DashboardFiltersProps {
  query: string;
  category: string;
  categories: readonly string[];
  count: number;
  onQuery: (query: string) => void;
  onCategory: (category: string) => void;
}

function DashboardFilters({ query, category, categories, count, onQuery, onCategory }: DashboardFiltersProps) {
  function clear(id: string, update: (value: string) => void) {
    update('');
    document.getElementById(id)?.focus();
  }

  return (
    <Card>
      <div className="dashboard-filter-controls">
        <SearchInput id="dashboard-search" label="Search Dashboard products" placeholder="Name or code" value={query}
          onChange={(event) => onQuery(event.currentTarget.value)} />
        {categories.length > 0 && (
          <FormField label="Product category">
            <Select id="dashboard-category" value={category} onChange={(event) => onCategory(event.currentTarget.value)}>
              <option value="">All categories</option>
              {categories.map((name) => <option value={name} key={name} dir="auto">{name}</option>)}
            </Select>
          </FormField>
        )}
      </div>
      <div className="dashboard-filter-summary">
        <p role="status">{quantity(count)} {count === 1 ? 'product matches' : 'products match'} the current filters.</p>
        <div className="filter-chips">
          {query.trim() && <Button variant="ghost" aria-label={`Clear product search for ${query.trim()}`} title={query.trim()} onClick={() => clear('dashboard-search', onQuery)}>
            Search <bdi>“{query.trim()}”</bdi> · Clear
          </Button>}
          {category && <Button variant="ghost" aria-label={`Clear category filter for ${category}`} title={category} onClick={() => clear('dashboard-category', onCategory)}>
            <bdi>{category}</bdi> · Clear
          </Button>}
        </div>
      </div>
    </Card>
  );
}

export function Dashboard({ products, source, linkedOverhead, onOpenProduct, onViewAll }: DashboardProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const categories = useMemo(() => dashboardCategories(products), [products]);
  const selectedCategory = categories.includes(category) ? category : '';
  const filtered = useMemo(() => filterDashboard(products, query, selectedCategory), [products, query, selectedCategory]);
  const model = useMemo(() => dashboardModel(filtered), [filtered]);
  const day = useMemo(() => sampleDayAnalysis(linkedOverhead), [linkedOverhead]);
  const insight = dashboardInsight(model.highest[0], model.average);
  return (
    <div className="executive-dashboard screen-stack">
      <div className="executive-intro">
        <h2>Production cost overview</h2>
        <p>Compare standard product costs and see how the invented production day performed.</p>
        <SourceBadge source={source} />
      </div>
      <DashboardFilters query={query} category={selectedCategory} categories={categories} count={filtered.length}
        onQuery={setQuery} onCategory={setCategory} />
      <dl className="metrics executive-metrics" aria-label="Key cost figures">
        <ProductStats model={model} source={source} />
        <SampleDayStat day={day} />
      </dl>
      {insight && <p className="dashboard-insight"><bdi>{insight.name}</bdi> has the highest standard cost at {insight.price} SAR/m². {insight.comparison}</p>}
      {model.costedCount < filtered.length && (
        <Alert tone="warning" heading={states.dashboardPartialCosts.title}>{states.dashboardPartialCosts.description}</Alert>
      )}
      <div className="executive-grid">
        <RankingChart products={filtered} maximum={model.maximum} source={source} onOpen={onOpenProduct} />
        <CompositionChart products={filtered} source={source} onOpen={onOpenProduct} />
      </div>
      <SampleDayCharts day={day} />
      <AtAGlance key={JSON.stringify([query.trim(), selectedCategory])} products={filtered}
        source={source} onOpenProduct={onOpenProduct} onViewAll={onViewAll} hasFilters={Boolean(query.trim() || selectedCategory)} />
    </div>
  );
}
