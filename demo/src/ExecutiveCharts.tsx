import type Decimal from 'decimal.js';
import { useState, type ReactNode } from 'react';
import { SourceBadge, type CatalogSource } from './AppShell';
import type { CostedProduct } from './catalog';
import { states } from './content/states';
import { ChartDataView, ChartMarkTip, ChartTable } from './ChartDataView';
import { CostComposition } from './CostComposition';
import { costComposition } from './dashboardModel';
import { rankProducts, topContributors, varianceBridge } from './executiveModel';
import { money, percent, varianceMoney } from './format';
import { TermHeading } from './GlossaryTip';
import type { GlossaryKey } from './content/glossary';
import { varianceSignCopy } from './content/status';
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

function ChartHeading({ title, term, source }: { title: string; term: GlossaryKey; source: CatalogSource }) {
  return <div className="chart-heading"><TermHeading term={term}>{title}</TermHeading><SourceBadge source={source} /></div>;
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

function RankingPlot({ ranks, maximum, onOpen }: {
  ranks: ReturnType<typeof rankProducts>; maximum: Decimal; onOpen: OpenProduct;
}) {
  return (
    <div className="executive-rank-list">
      <Axis minimum={0} maximum={maximum} />
      {ranks.map(({ product, catalogIndex, cost, widthPct }) => (
        <Button key={catalogIndex} variant="ghost" className="executive-mark"
          aria-label={`${product.label}, ${product.code}, ${money(cost.totalCost)} ${perArea}. Open Product Card`}
          onClick={() => onOpen(catalogIndex)}>
          <MarkLabel name={product.label}><small><bdi>{product.code}</bdi></small></MarkLabel>
          <span className="mark-value"><bdi>{money(cost.totalCost)}</bdi><Icon name="forward" /></span>
          <Bar width={widthPct} tone="is-total" />
          <ChartMarkTip><bdi>{product.label}</bdi> · {money(cost.totalCost)} {perArea}</ChartMarkTip>
        </Button>
      ))}
    </div>
  );
}

function RankingTable({ ranks, onOpen }: { ranks: ReturnType<typeof rankProducts>; onOpen: OpenProduct }) {
  return <ChartTable label="Standard cost ranking as table" subject="Product"
    columns={[{ label: 'Standard cost (SAR/m²)', numeric: true }]}
    rows={ranks.map(({ product, catalogIndex, cost }) => ({
      key: catalogIndex,
      label: <Button variant="ghost" onClick={() => onOpen(catalogIndex)}><bdi>{product.label}</bdi> · <bdi>{product.code}</bdi></Button>,
      values: [money(cost.totalCost)],
    }))} />;
}

export function RankingChart({ products, maximum, source, onOpen }: {
  products: readonly CostedProduct[]; maximum: Decimal | null; source: CatalogSource; onOpen: OpenProduct;
}) {
  const [order, setOrder] = useState<RankingOrder>('highest');
  const ranks = rankProducts(products, order);
  const first = ranks[0];
  return (
    <Card className="executive-card">
      <ChartHeading title="Standard cost per m² ranking" term="standardCost" source={source} />
      <div className="chart-controls">
        <SegmentedControl<RankingOrder> label="Ranking order" value={order} onChange={setOrder}
          options={[{ value: 'highest', label: 'Highest 10' }, { value: 'lowest', label: 'Lowest 10' }]} />
      </div>
      {ranks.length < 2 || !maximum?.gt(0) ? (
        <EmptyState heading={states.rankingEmpty.title}
          action={first && <Button variant="ghost" onClick={() => onOpen(first.catalogIndex)}>Open Product Card</Button>}>
          {states.rankingEmpty.description}
        </EmptyState>
      ) : (
        <ChartDataView label="Standard cost ranking"
          summary={`Standard costs in SAR per square meter, ${order} first. The scale ends at ${money(maximum)}.`}
          table={<RankingTable ranks={ranks} onOpen={onOpen} />}>
          <RankingPlot ranks={ranks} maximum={maximum} onOpen={onOpen} />
        </ChartDataView>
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
      <ChartHeading title="Cost composition" term="costComposition" source={source} />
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
      <p className="chart-note">Cost components for matching products in {perArea}. Figures are rounded for display.</p>
      {segments.length > 0 ? (
        <ChartDataView label="Cost composition"
          summary={`Cost components in SAR per square meter for ${mode === 'average' ? 'the simple average of calculated product costs' : selected?.product.label ?? 'the chosen product'}.`}
          table={<ChartTable label="Cost composition as table" subject="Component"
            columns={[{ label: 'Amount (SAR/m²)', numeric: true }, { label: 'Share of cost (%)', numeric: true }]}
            rows={segments.map(({ id, label, amount, share }) => ({ key: id, label, values: [money(amount), percent(share)] }))} />}>
          <CostComposition segments={segments} standalone={false} />
        </ChartDataView>
      ) : <CostComposition segments={segments} />}
    </Card>
  );
}

function BridgePlot({ bridge }: { bridge: Bridge }) {
  return (
    <div className="executive-rank-list">
      <Axis minimum={bridge.minimum} maximum={bridge.maximum} />
      {bridge.rows.map(({ id, label, kind, value, offsetPct, widthPct }) => {
        const amount = kind === 'total' ? money(value) : varianceMoney(value);
        const direction = kind === 'change' ? costVariancePresentation(value).detail : '';
        return (
          <div className="executive-mark" key={id} tabIndex={0} role="group" aria-label={`${label}, ${amount} ${perArea} ${direction}`}>
            <MarkLabel name={label}>{null}</MarkLabel>
            <span className="mark-value"><bdi>{amount}</bdi>{direction && <small>{direction}</small>}</span>
            <Bar offset={offsetPct} width={widthPct} tone={kind === 'total' ? 'is-total' : value.isNegative() ? 'is-decrease' : 'is-increase'} />
            <ChartMarkTip>{label} · {amount} {perArea} {direction}</ChartMarkTip>
          </div>
        );
      })}
    </div>
  );
}

function BridgeTable({ bridge }: { bridge: Bridge }) {
  return <ChartTable label="Standard to actual cost bridge as table" subject="Cost or variance"
    columns={[{ label: 'Amount (SAR/m²)', numeric: true }, { label: 'Running cost (SAR/m²)', numeric: true }, { label: 'Direction', numeric: false }]}
    rows={bridge.rows.map(({ id, label, kind, value, after }) => ({
      key: id, label, values: [kind === 'total' ? money(value) : varianceMoney(value),
        money(after), kind === 'total' ? 'Total' : costVariancePresentation(value).detail],
    }))} />;
}

export function BridgeChart({ bridge }: { bridge: Bridge | null }) {
  return (
    <Card className="executive-card">
      <ChartHeading title="Standard to actual cost bridge" term="varianceBridge" source="sample" />
      {bridge === null ? <EmptyState heading={states.sampleBridgeUnavailable.title}>{states.sampleBridgeUnavailable.description}</EmptyState> : (
        <>
          <ChartDataView label="Standard to actual cost bridge" summary="The bars show how each variance changes standard cost into actual cost per square meter."
            table={<BridgeTable bridge={bridge} />}>
            <BridgePlot bridge={bridge} />
          </ChartDataView>
          <p className="chart-note">{varianceSignCopy} Mix and yield explain usage. Scrap is valued separately at {money(bridge.scrapPerM2)} {perArea}. Figures are rounded for display.</p>
        </>
      )}
    </Card>
  );
}

export function ContributorsChart({ contributors }: { contributors: Contributors }) {
  return (
    <Card className="executive-card">
      <ChartHeading title="Material variance, largest contributors" term="materialContributors" source="sample" />
      {contributors.length === 0 ? <EmptyState heading={states.sampleContributorsUnavailable.title}>{states.sampleContributorsUnavailable.description}</EmptyState> : (
        <>
          <p className="chart-note">Usage plus price variance for the whole sample day, in SAR.</p>
          <ChartDataView label="Largest material contributors"
            summary="Material usage and price variances for the sample day, ranked by the size of the difference in SAR."
            table={<ChartTable label="Largest material contributors as table" subject="Material"
              columns={[{ label: 'Variance (SAR)', numeric: true }, { label: 'Direction', numeric: false }]}
              rows={contributors.map(({ id, name, value }) => ({
                key: id, label: <bdi>{name}</bdi>, values: [varianceMoney(value), costVariancePresentation(value).detail],
              }))} />}>
            <div className="executive-rank-list">
              {contributors.map(({ id, name, value, widthPct }) => {
                const direction = costVariancePresentation(value).detail;
                return (
                  <div className="executive-mark" key={id} tabIndex={0} role="group"
                    aria-label={`${name}, ${varianceMoney(value)} SAR, ${direction}`}>
                    <MarkLabel name={name}>{null}</MarkLabel>
                    <span className="mark-value"><bdi>{varianceMoney(value)}</bdi><small>{direction}</small></span>
                    <Bar width={widthPct} tone={value.isNegative() ? 'is-decrease' : 'is-increase'} />
                    <ChartMarkTip><bdi>{name}</bdi> · {varianceMoney(value)} SAR · {direction}</ChartMarkTip>
                  </div>
                );
              })}
            </div>
          </ChartDataView>
        </>
      )}
    </Card>
  );
}
