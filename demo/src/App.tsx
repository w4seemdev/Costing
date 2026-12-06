import { useEffect, useMemo, useState } from 'react';
import { parseMixFixture } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';
import { AppShell, type CatalogSource, type Page } from './AppShell';
import { costCatalog } from './catalog';
import { NO_LOCAL_CATALOG } from './catalogLoading';
import { Dashboard } from './Dashboard';
import { DailyReportView } from './DailyReportView';
import { Guide } from './Guide';
import { sampleProducts } from './data/sample';
import { ProductCard } from './ProductCard';
import { StandardCosts } from './StandardCosts';
import { Skeleton } from './ui';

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
        if (response.ok && response.status !== NO_LOCAL_CATALOG) {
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
      {catalog.source === 'loading' && tab !== 'daily' && tab !== 'guide' && <Skeleton label="Loading product data…" />}
      <section hidden={tab !== 'dashboard' || catalog.source === 'loading'} data-screen="dashboard">
        <Dashboard products={products} onOpenProduct={openProduct} />
      </section>
      <section hidden={tab !== 'standard' || catalog.source === 'loading'} data-screen="standard">
        <StandardCosts products={products} linkedOverhead={linkedOverhead} activeIndex={productIndex}
          onLinkChange={setLinkedOverhead} onOpenProduct={openProduct} />
      </section>
      <section hidden={tab !== 'product' || catalog.source === 'loading'} data-screen="product">
        <ProductCard products={products} index={products[productIndex] ? productIndex : 0}
          onSelect={setProductIndex} onBack={() => setTab('standard')} />
      </section>
      <section hidden={tab !== 'daily'} data-screen="daily"><DailyReportView linkedOverhead={linkedOverhead} /></section>
      <section hidden={tab !== 'guide'} data-screen="guide"><Guide onStart={() => setTab('dashboard')} /></section>
    </AppShell>
  );
}
