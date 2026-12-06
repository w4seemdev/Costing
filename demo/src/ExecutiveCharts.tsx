import type Decimal from 'decimal.js';
import { useState, type ReactNode } from 'react';
import { SourceBadge, type CatalogSource } from './AppShell';
import type { CostedProduct } from './catalog';
import { CostComposition } from './CostComposition';
import { costComposition } from './dashboardModel';
import { rankProducts, topContributors, varianceBridge } from './executiveModel';
import { money, varianceMoney } from './format';
import { Icon } from './Icon';
import { costVariancePresentation } from './reportPresentation';
import { Button, Card, EmptyState, FormField, Select } from './ui';
import { SegmentedControl } from './uiControls';

type RankingOrder = 'highest' | 'lowest';
type CompositionMode = 'average' | 'product';
type Bridge = ReturnType<typeof varianceBridge>;
type Contributors = ReturnType<typeof topContributors>;
type OpenProduct = (index: number) => void;
const perArea = 'SAR/m²';

function ChartHeading({ title, source }: { title: string; source: CatalogSource }) {
  return <div className="chart-heading"><h2>{title}</h2><SourceBadge source={source} /></div>;
}

function Axis({ minimum, maximum }: { minimum: Decimal | number; maximum: Decimal }) {
  return <div className="chart-axis"><span>{money(minimum)}</span><span>{money(maximum)} {perArea}</span></div>;
}

function Bar({ offset = 0, width, tone }: { offset?: number; width: number; tone: string }) {
  return (
    <span className="chart-track" aria-hidden="true">
      <span className={`chart-bar ${tone}`} style={{ insetInlineStart: `${offset}%`, inlineSize: `${width}%` }} />
    </span>
  );
}

function MarkLabel({ name, children }: { name: string; children: ReactNode }) {
  return <span className="mark-name" title={name}><bdi>{name}</bdi>{children}</span>;
}

export function RankingChart({ products, maximum, source, onOpen }: {
  products: readonly CostedProduct[]; maximum: Decimal | null; source: CatalogSource; onOpen: OpenProduct;
}) {
  const [order, setOrder] = useState<RankingOrder>('highest');
  const ranks = rankProducts(products, order);
  const first = ranks[0];
  return (
    <Card className="executive-card">
      <ChartHeading title="Standard cost per m² ranking" source={source} />
      <div className="chart-controls">
        <SegmentedControl<RankingOrder> label="Ranking order" value={order} onChange={setOrder}
          options={[{ value: 'highest', label: 'Highest 10' }, { value: 'lowest', label: 'Lowest 10' }]} />
      </div>
      {ranks.length < 2 || !maximum?.gt(0) ? (
        <EmptyState heading="A ranking needs comparable costs"
          action={first && <Button variant="ghost" onClick={() => onOpen(first.catalogIndex)}>Open Product Card</Button>}>
          Show at least two products with calculated costs and a positive maximum.
        </EmptyState>
      ) : (
        <div className="executive-rank-list">
          <Axis minimum={0} maximum={maximum} />
          {ranks.map(({ product, catalogIndex, cost, widthPct }) => (
            <Button key={catalogIndex} variant="ghost" className="executive-mark"
              aria-label={`${product.label}, ${product.code}, ${money(cost.totalCost)} ${perArea}. Open Product Card`}
              onClick={() => onOpen(catalogIndex)}>
              <MarkLabel name={product.label}><small><bdi>{product.code}</bdi></small></MarkLabel>
              <span className="mark-value"><bdi>{money(cost.totalCost)}</bdi><Icon name="forward" /></span>
              <Bar width={widthPct} tone="is-total" />
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

export function CompositionChart({ products, source, onOpen }: {
  products: readonly CostedProduct[]; source: CatalogSource; onOpen: OpenProduct;
}) {
  const [mode, setMode] = useState<CompositionMode>('average');
  const [index, setIndex] = useState(0);
  const available = products.flatMap((entry) => entry.cost === null ? [] : [{ ...entry, cost: entry.cost }]);
  const selected = available.find(({ catalogIndex }) => catalogIndex === index) ?? available[0];
  const segments = costComposition(mode === 'average' ? available.map(({ cost }) => cost) : selected ? [selected.cost] : []);
  return (
    <Card className="executive-card">
      <ChartHeading title="Cost composition" source={source} />
      <SegmentedControl<CompositionMode> label="Cost composition scope" value={mode} onChange={setMode}
        options={[{ value: 'average', label: 'Simple average of all products' }, { value: 'product', label: 'Chosen product' }]} />
      {mode === 'product' && selected && (
        <div className="chart-controls">
          <FormField label="Composition product">
            <Select value={selected.catalogIndex} onChange={(event) => setIndex(Number(event.currentTarget.value))}>
              {available.map(({ product, catalogIndex }) => (
                <option key={catalogIndex} value={catalogIndex}>{`\u2068${product.label}\u2069 · \u2068${product.code}\u2069`}</option>
              ))}
            </Select>
          </FormField>
          <Button variant="ghost" onClick={() => onOpen(selected.catalogIndex)}>Open Product Card</Button>
        </div>
      )}
      <p className="chart-note">Cost components in {perArea}. Figures are rounded for display.</p>
      <CostComposition segments={segments} />
    </Card>
  );
}

export function BridgeChart({ bridge }: { bridge: Bridge | null }) {
  return (
    <Card className="executive-card">
      <ChartHeading title="Standard to actual cost bridge" source="sample" />
      {bridge === null ? <EmptyState heading="Cost bridge unavailable">Open Daily Report to review the sample inputs.</EmptyState> : (
        <>
          <div className="executive-rank-list">
            <Axis minimum={bridge.minimum} maximum={bridge.maximum} />
            {bridge.rows.map(({ id, label, kind, value, offsetPct, widthPct }) => (
              <div className="executive-mark" key={id}>
                <MarkLabel name={label}>{null}</MarkLabel>
                <span className="mark-value">
                  <bdi>{kind === 'total' ? money(value) : varianceMoney(value)}</bdi>
                  {kind === 'change' && <small>{costVariancePresentation(value).detail}</small>}
                </span>
                <Bar offset={offsetPct} width={widthPct} tone={kind === 'total' ? 'is-total' : value.isNegative() ? 'is-decrease' : 'is-increase'} />
              </div>
            ))}
          </div>
          <p className="chart-note">Mix and yield explain usage. Scrap is valued separately at {money(bridge.scrapPerM2)} {perArea}. Figures are rounded for display.</p>
        </>
      )}
    </Card>
  );
}

export function ContributorsChart({ contributors }: { contributors: Contributors }) {
  return (
    <Card className="executive-card">
      <ChartHeading title="Material variance, largest contributors" source="sample" />
      {contributors.length === 0 ? <EmptyState heading="Material variances unavailable">Open Daily Report to review the sample materials.</EmptyState> : (
        <>
          <p className="chart-note">Usage plus price variance for the whole sample day, in SAR.</p>
          <div className="executive-rank-list">
            {contributors.map(({ id, name, value, widthPct }) => (
              <div className="executive-mark" key={id}>
                <MarkLabel name={name}>{null}</MarkLabel>
                <span className="mark-value"><bdi>{varianceMoney(value)}</bdi><small>{costVariancePresentation(value).detail}</small></span>
                <Bar width={widthPct} tone={value.isNegative() ? 'is-decrease' : 'is-increase'} />
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
