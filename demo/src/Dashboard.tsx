import { dashboardModel, type RankedProduct } from './dashboardModel';
import type { CostedProduct } from './catalog';
import { CostComposition } from './CostComposition';
import { Icon } from './Icon';
import { money, quantity } from './format';
import { Alert, Button, Card, StatCard } from './ui';

function Ranking({ title, entries, onOpen }: {
  title: string; entries: readonly RankedProduct[]; onOpen: (index: number) => void;
}) {
  if (entries.length === 0) return null;

  return (
    <div className="ranking-group">
      <h3>{title}</h3>
      <ol>
        {entries.map(({ product, catalogIndex, cost, widthPct }) => (
          <li key={catalogIndex}>
            <Button variant="ghost" className="ranking-row" onClick={() => onOpen(catalogIndex)}>
              <span className="ranking-product"><bdi>{product.label}</bdi> <bdi>{product.code}</bdi></span>
              <span className="ranking-amount"><bdi>{money(cost.totalCost)}</bdi><Icon name="forward" /></span>
              <span className="ranking-track" aria-hidden="true"><span style={{ width: `${widthPct}%` }} /></span>
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Dashboard({ products, onOpenProduct }: {
  products: readonly CostedProduct[]; onOpenProduct: (index: number) => void;
}) {
  const model = dashboardModel(products);
  return (
    <div className="screen-stack">
      <dl className="metrics dashboard-metrics" aria-label="Catalog cost summary">
        <StatCard label="Product count" value={quantity(products.length)} detail="products" />
        <StatCard label="Average standard cost" value={model.average === null ? '—' : money(model.average)} detail="SAR/m²" />
        <StatCard label="Lowest standard cost" value={model.minimum === null ? '—' : money(model.minimum)} detail="SAR/m²" />
        <StatCard label="Highest standard cost" value={model.maximum === null ? '—' : money(model.maximum)} detail="SAR/m²" />
      </dl>
      {model.costedCount < products.length && (
        <Alert tone="warning">Some products could not be costed. See Standard Costs for the affected rows.</Alert>
      )}
      <div className="dashboard-grid">
        <Card>
          <div className="section-heading">
            <h2>Cost ranking</h2>
            <p>Standard cost in SAR/m²</p>
          </div>
          {model.costedCount === 0 && <p className="empty-state">No calculated costs to rank.</p>}
          <Ranking title="Highest costs" entries={model.highest} onOpen={onOpenProduct} />
          <Ranking title="Lowest costs" entries={model.lowest} onOpen={onOpenProduct} />
        </Card>
        <Card>
          <div className="section-heading">
            <h2>Average cost composition</h2>
            <p>Mean component costs in SAR/m²</p>
          </div>
          <CostComposition segments={model.segments} />
          {model.segments.length > 0 && <p>Figures are rounded for display.</p>}
        </Card>
      </div>
    </div>
  );
}
