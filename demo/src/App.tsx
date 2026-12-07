import { useEffect, useMemo, useState } from 'react';
import { parseMixFixture } from '../../src/import/mixFixture';
import type { MixProduct } from '../../src/import/mixFixture';
import { AppShell, SourceBadge, type CatalogSource, type Page } from './AppShell';
import { costCatalog } from './catalog';
import { NO_LOCAL_CATALOG } from './catalogLoading';
import { states } from './content/states';
import { Dashboard } from './Dashboard';
import { DailyReportView } from './DailyReportView';
import { Guide } from './Guide';
import { HowToRead } from './HowToRead';
import { sampleProducts } from './data/sample';
import { ProductCard } from './ProductCard';
import { StandardCosts } from './StandardCosts';
import { StartHere, StepNav } from './StepNav';
import { Button, ErrorState, Skeleton } from './ui';

interface Catalog {
  products: readonly MixProduct[];
  source: CatalogSource;
  localReadFailed?: boolean;
}

const sampleCatalog: Catalog = { products: sampleProducts, source: 'sample' };
const development = import.meta.env?.DEV;

function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(development ? { products: [], source: 'loading' } : sampleCatalog);
  const [attempt, setAttempt] = useState(0);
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
        } else if (!response.ok) {
          next = { ...sampleCatalog, localReadFailed: true };
        }
      } catch {
        next = { ...sampleCatalog, localReadFailed: true };
      }
      if (!request.signal.aborted) setCatalog(next);
    }
    void loadFixture();
    return () => request.abort();
  }, [attempt]);

  function retry() {
    setCatalog({ products: [], source: 'loading', localReadFailed: true });
    setAttempt((current) => current + 1);
  }
  return { catalog, retry };
}

function CatalogNotice({ catalog, retry }: { catalog: Catalog; retry: () => void }) {
  const loading = catalog.source === 'loading';
  if (catalog.localReadFailed) {
    const copy = loading ? states.catalogRetrying : states.catalogLoadFailed;
    return (
      <ErrorState heading={copy.title}
        action={<Button variant="secondary" loading={loading} onClick={retry}>Retry local product data</Button>}>
        {copy.description}
      </ErrorState>
    );
  }
  return loading ? <Skeleton label={states.catalogLoading.title} /> : null;
}

function PrintSource({ source }: { source: CatalogSource }) {
  return <footer className="print-source">{source === 'local' ? 'Local product data' : 'Generated from invented sample data'}</footer>;
}

function PrintHeading({ title, source }: { title: string; source: CatalogSource }) {
  return <header className="print-heading"><h1>{title}</h1><SourceBadge source={source} /></header>;
}

export function App() {
  const [tab, setTab] = useState<Page>('dashboard');
  const [linkedOverhead, setLinkedOverhead] = useState(false);
  const [selection, setSelection] = useState<{ index: number; catalog: readonly MixProduct[] } | null>(null);
  const { catalog, retry } = useCatalog();
  const products = useMemo(() => costCatalog(catalog.products, linkedOverhead), [catalog.products, linkedOverhead]);
  const productIndex = selection?.catalog === catalog.products ? selection.index : 0;

  function selectProduct(index: number) {
    setSelection({ index, catalog: catalog.products });
  }

  function openProduct(index: number) {
    selectProduct(index);
    setTab('product');
  }

  return (
    <AppShell page={tab} source={catalog.source} onNavigate={setTab}>
      {tab !== 'daily' && tab !== 'guide' && <CatalogNotice catalog={catalog} retry={retry} />}
      <section hidden={tab !== 'dashboard' || catalog.source === 'loading'} data-screen="dashboard">
        <StartHere onNavigate={setTab} />
        <HowToRead page="dashboard" />
        <Dashboard key={catalog.source} products={products} source={catalog.source} linkedOverhead={linkedOverhead}
          onOpenProduct={openProduct} onViewAll={() => setTab('standard')} />
        <StepNav page="dashboard" onNavigate={setTab} />
      </section>
      <section hidden={tab !== 'standard' || catalog.source === 'loading'} data-screen="standard">
        <HowToRead page="standard" />
        <StandardCosts key={catalog.source} products={products} linkedOverhead={linkedOverhead} activeIndex={productIndex}
          onLinkChange={setLinkedOverhead} onOpenProduct={openProduct} />
        <StepNav page="standard" onNavigate={setTab} />
      </section>
      <section hidden={tab !== 'product' || catalog.source === 'loading'} data-screen="product">
        <HowToRead page="product" />
        <PrintHeading title="Product Card" source={catalog.source} />
        <ProductCard products={products} index={products[productIndex] ? productIndex : 0}
          onSelect={selectProduct} onBack={() => setTab('standard')} />
        <PrintSource source={catalog.source} />
        <StepNav page="product" onNavigate={setTab} />
      </section>
      <section hidden={tab !== 'daily'} data-screen="daily">
        <HowToRead page="daily" />
        <PrintHeading title="Daily Report" source="sample" />
        <DailyReportView linkedOverhead={linkedOverhead} />
        <PrintSource source="sample" />
        <StepNav page="daily" onNavigate={setTab} />
      </section>
      <section hidden={tab !== 'guide'} data-screen="guide">
        <HowToRead page="guide" />
        <Guide onNavigate={setTab} />
        <StepNav page="guide" onNavigate={setTab} />
      </section>
    </AppShell>
  );
}
