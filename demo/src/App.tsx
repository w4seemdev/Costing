import Decimal from 'decimal.js';
import { useEffect, useMemo, useState } from 'react';
import { sum } from '../../src/engine/money';
import type { StandardCostResult } from '../../src/engine/types';
import { parseMixFixture } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';
import { costProduct } from './catalog';
import { DailyReportView } from './DailyReportView';
import { sampleProducts } from './data/sample';
import { money, quantity } from './format';

const tabs = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'standard', label: 'Standard Costs' },
  { id: 'product', label: 'Product Card' },
  { id: 'daily', label: 'Daily Report' },
] as const;

type Tab = (typeof tabs)[number]['id'];

const breakdown = [
  ['rmCost', 'Raw materials'],
  ['rmWithWaste', 'Materials with waste'],
  ['labor', 'Labor'],
  ['consumables', 'Consumables'],
  ['depreciation', 'Depreciation'],
  ['overhead', 'Overhead'],
  ['totalCost', 'Total cost'],
  ['price', 'Suggested price'],
  ['margin', 'Margin'],
] as const satisfies readonly (readonly [keyof StandardCostResult, string])[];

interface CostedProduct {
  product: MixProduct;
  cost: StandardCostResult | null;
}

function useCatalog() {
  const [fixtureProducts, setFixtureProducts] = useState<readonly MixProduct[] | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const request = new AbortController();
    async function loadFixture() {
      try {
        const response = await fetch('/api/mix', { signal: request.signal });
        if (!response.ok) return;
        const fixture = parseMixFixture(await response.json());
        if (!request.signal.aborted) setFixtureProducts(fixture.products);
      } catch {
        // Keep the sample catalog when the local fixture cannot be loaded.
      }
    }
    void loadFixture();
    return () => request.abort();
  }, []);
  return { products: fixtureProducts ?? sampleProducts, sample: fixtureProducts === null };
}

function costCatalog(products: readonly MixProduct[], linkedOverhead: boolean): CostedProduct[] {
  return products.map((product) => {
    try {
      return { product, cost: costProduct(product, linkedOverhead) };
    } catch {
      return { product, cost: null };
    }
  });
}

function Dashboard({ products }: { products: readonly CostedProduct[] }) {
  const totals = products.flatMap(({ cost }) => cost === null ? [] : [cost.totalCost]);
  const average = totals.length ? money(sum(totals).div(totals.length)) : '—';
  const minimum = totals.length ? money(Decimal.min(...totals)) : '—';
  const maximum = totals.length ? money(Decimal.max(...totals)) : '—';
  const metrics = [
    ['Products', quantity(products.length)],
    ['Average standard cost', average],
    ['Lowest standard cost', minimum],
    ['Highest standard cost', maximum],
  ];
  return (
    <div className="panel">
      <div className="section-heading">
        <h2>Dashboard</h2>
        <p>Standard costs in SAR per m²</p>
      </div>
      <dl className="metrics">
        {metrics.map(([label, value]) => (
          <div className="metric" key={label}>
            <dt>{label}</dt>
            <dd><bdi>{value}</bdi></dd>
          </div>
        ))}
      </dl>
      {totals.length < products.length && (
        <p className="notice notice-warning">Some products could not be costed. See Standard Costs for the affected rows.</p>
      )}
    </div>
  );
}

interface StandardTableProps {
  products: readonly CostedProduct[];
  linkedOverhead: boolean;
  onLinkChange: (enabled: boolean) => void;
  onOpenProduct: (index: number) => void;
}

function StandardTable({ products, linkedOverhead, onLinkChange, onOpenProduct }: StandardTableProps) {
  return (
    <div className="panel">
      <div className="toolbar">
        <div className="section-heading">
          <h2>Standard Costs</h2>
          <p>All amounts in SAR per m²</p>
        </div>
        <label><input type="checkbox" checked={linkedOverhead} onChange={(event) => onLinkChange(event.target.checked)} /> Link overhead to production</label>
      </div>
      {products.length === 0 ? <p>No products are available.</p> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Standard costs table">
          <table aria-label="Standard cost by product">
            <thead>
              <tr><th scope="col">Product</th>{breakdown.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {products.map(({ product, cost }, index) => (
                <tr key={index}>
                  <th scope="row">
                    <button type="button" onClick={() => onOpenProduct(index)}>
                      <bdi>{product.label}</bdi> · <bdi>{product.code}</bdi>
                    </button>
                  </th>
                  {cost === null
                    ? <td colSpan={breakdown.length}>Standard cost unavailable.</td>
                    : breakdown.map(([key]) => <td key={key}><bdi>{money(cost[key])}</bdi></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ProductCard({ products, index, onSelect }: {
  products: readonly CostedProduct[]; index: number; onSelect: (index: number) => void;
}) {
  const selected = products[index];
  return (
    <div className="panel">
      <div className="toolbar">
        <div className="section-heading">
          <h2>Product Card</h2>
          <p>Cost breakdown in SAR per m²</p>
        </div>
        {selected && (
          <label>Product
            <select value={index} onChange={(event) => onSelect(Number(event.target.value))}>
              {products.map(({ product }, i) => (
                <option key={i} value={i}>{`\u2068${product.label}\u2069 · \u2068${product.code}\u2069`}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {selected ? <ProductDetails {...selected} /> : <p>No products are available.</p>}
    </div>
  );
}

function ProductDetails({ product, cost }: CostedProduct) {
  return (
    <>
      <h3><bdi>{product.label}</bdi> · <bdi>{product.code}</bdi></h3>
      <p><bdi>{product.description}</bdi></p>
      {cost === null ? <p className="notice notice-error">Standard cost unavailable.</p> : (
        <dl className="cost-card-list">
          {breakdown.map(([key, label]) => (
            <div key={key}><dt>{label}</dt><dd><bdi>{money(cost[key])}</bdi></dd></div>
          ))}
        </dl>
      )}
    </>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [linkedOverhead, setLinkedOverhead] = useState(false);
  const [productIndex, setProductIndex] = useState(0);
  const catalog = useCatalog();
  const products = useMemo(() => costCatalog(catalog.products, linkedOverhead), [catalog.products, linkedOverhead]);

  function openProduct(index: number) {
    setProductIndex(index);
    setTab('product');
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="site-brand"><span className="brand-mark" aria-hidden="true" /><h1>Production Costing</h1></div>
        {catalog.sample && <p className="notice notice-warning" role="status">Sample data (invented)</p>}
      </header>
      <nav className="app-nav" aria-label="Production costing">
        {tabs.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <main>
        <section hidden={tab !== 'dashboard'}><Dashboard products={products} /></section>
        <section hidden={tab !== 'standard'}>
          <StandardTable products={products} linkedOverhead={linkedOverhead}
            onLinkChange={setLinkedOverhead} onOpenProduct={openProduct} />
        </section>
        <section hidden={tab !== 'product'}>
          <ProductCard products={products} index={products[productIndex] ? productIndex : 0} onSelect={setProductIndex} />
        </section>
        <section hidden={tab !== 'daily'}><DailyReportView linkedOverhead={linkedOverhead} /></section>
      </main>
    </div>
  );
}
