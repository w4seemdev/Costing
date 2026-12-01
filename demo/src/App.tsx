import { useEffect, useMemo, useState } from 'react';
import type { StandardCostResult } from '../../src/engine/types';
import { parseMixFixture } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';
import { AppShell, type CatalogSource, type Page } from './AppShell';
import { costCatalog, type CostedProduct } from './catalog';
import { Dashboard } from './Dashboard';
import { DailyReportView } from './DailyReportView';
import { sampleProducts } from './data/sample';
import { money } from './format';
import { Button, Card, DataTable, Field } from './ui';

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

interface Catalog {
  products: readonly MixProduct[];
  source: CatalogSource;
}

const sampleCatalog: Catalog = { products: sampleProducts, source: 'sample' };
const development = import.meta.env?.DEV;

function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(development ? { products: [], source: 'loading' } : sampleCatalog);
  useEffect(() => {
    if (!development) return;
    const request = new AbortController();
    async function loadFixture() {
      let next = sampleCatalog;
      try {
        const response = await fetch('/api/mix', { signal: request.signal });
        if (response.ok) {
          const fixture = parseMixFixture(await response.json());
          next = { products: fixture.products, source: 'local' };
        }
      } catch {
        // Keep the sample catalog when the local fixture cannot be loaded.
      }
      if (!request.signal.aborted) setCatalog(next);
    }
    void loadFixture();
    return () => request.abort();
  }, []);
  return catalog;
}

interface StandardTableProps {
  products: readonly CostedProduct[];
  linkedOverhead: boolean;
  onLinkChange: (enabled: boolean) => void;
  onOpenProduct: (index: number) => void;
}

function StandardTable({ products, linkedOverhead, onLinkChange, onOpenProduct }: StandardTableProps) {
  return (
    <Card>
      <div className="toolbar">
        <div className="section-heading">
          <h2>Product costs</h2>
          <p>All amounts in SAR per m²</p>
        </div>
        <label><input type="checkbox" checked={linkedOverhead} onChange={(event) => onLinkChange(event.target.checked)} /> Link overhead to production</label>
      </div>
      {products.length === 0 ? <p>No products are available.</p> : (
        <DataTable label="Standard costs table">
            <thead>
              <tr><th scope="col">Product</th>{breakdown.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {products.map(({ product, cost }, index) => (
                <tr key={index}>
                  <th scope="row">
                    <Button variant="quiet" onClick={() => onOpenProduct(index)}>
                      <bdi>{product.label}</bdi> · <bdi>{product.code}</bdi>
                    </Button>
                  </th>
                  {cost === null
                    ? <td colSpan={breakdown.length}>Standard cost unavailable.</td>
                    : breakdown.map(([key]) => <td key={key}><bdi>{money(cost[key])}</bdi></td>)}
                </tr>
              ))}
            </tbody>
        </DataTable>
      )}
    </Card>
  );
}

function ProductCard({ products, index, onSelect }: {
  products: readonly CostedProduct[]; index: number; onSelect: (index: number) => void;
}) {
  const selected = products[index];
  return (
    <Card>
      <div className="toolbar">
        <div className="section-heading">
          <h2>Product selection</h2>
          <p>Cost breakdown in SAR per m²</p>
        </div>
        {selected && (
          <Field label="Product">
            <select value={index} onChange={(event) => onSelect(Number(event.target.value))}>
              {products.map(({ product }, i) => (
                <option key={i} value={i}>{`\u2068${product.label}\u2069 · \u2068${product.code}\u2069`}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {selected ? <ProductDetails {...selected} /> : <p>No products are available.</p>}
    </Card>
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
  const [tab, setTab] = useState<Page>('dashboard');
  const [linkedOverhead, setLinkedOverhead] = useState(false);
  const [productIndex, setProductIndex] = useState(0);
  const catalog = useCatalog();
  const products = useMemo(() => costCatalog(catalog.products, linkedOverhead), [catalog.products, linkedOverhead]);

  function openProduct(index: number) {
    setProductIndex(index);
    setTab('product');
  }

  return (
    <AppShell page={tab} source={catalog.source} onNavigate={setTab}>
      {catalog.source === 'loading' && tab !== 'daily' && <Card aria-busy="true"><p>Loading product data…</p></Card>}
      <section hidden={tab !== 'dashboard' || catalog.source === 'loading'} data-screen="dashboard">
        <Dashboard products={products} onOpenProduct={openProduct} />
      </section>
      <section hidden={tab !== 'standard' || catalog.source === 'loading'} data-screen="standard">
        <StandardTable products={products} linkedOverhead={linkedOverhead}
          onLinkChange={setLinkedOverhead} onOpenProduct={openProduct} />
      </section>
      <section hidden={tab !== 'product' || catalog.source === 'loading'} data-screen="product">
        <ProductCard products={products} index={products[productIndex] ? productIndex : 0} onSelect={setProductIndex} />
      </section>
      <section hidden={tab !== 'daily'} data-screen="daily"><DailyReportView linkedOverhead={linkedOverhead} /></section>
    </AppShell>
  );
}
