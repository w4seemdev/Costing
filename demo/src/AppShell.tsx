import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icon } from './Icon';
import { Badge, Button } from './ui';
import { Breadcrumb, InfoTip } from './uiControls';

const navigation = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'standard', label: 'Standard Costs' },
  { id: 'product', label: 'Product Card' },
  { id: 'daily', label: 'Daily Report' },
  { id: 'guide', label: 'Guide' },
] as const;

export type Page = (typeof navigation)[number]['id'];
export type CatalogSource = 'loading' | 'sample' | 'local';

const sources = {
  loading: { label: 'Loading product data', description: 'The app is looking for a local product catalog.' },
  sample: { label: 'Sample data (invented)', description: 'These product records are invented examples used to show how costing works.' },
  local: { label: 'Local product data', description: 'The product catalog was loaded from the optional file on this computer.' },
} as const;

export function SourceBadge({ source }: { source: CatalogSource }) {
  return <Badge tone={source === 'sample' ? 'warning' : 'info'}>{sources[source].label}</Badge>;
}

interface ShellProps {
  page: Page;
  source: CatalogSource;
  onNavigate: (page: Page) => void;
  children: ReactNode;
}

type NavigationProps = Pick<ShellProps, 'page' | 'onNavigate'>;

function Navigation({ page, onNavigate }: NavigationProps) {
  return (
    <nav className="erp-nav" aria-label="Primary navigation">
      {navigation.map(({ id, label }) => (
        <Button variant="ghost" key={id} aria-current={page === id ? 'page' : undefined}
          aria-label={label} title={label} onClick={() => onNavigate(id)}>
          <Icon name={id} />
          <span className="erp-nav-label">{label}</span>
        </Button>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="erp-brand">
      <span className="erp-mark"><Icon name="brand" /></span>
      <span className="erp-brand-label">Production Costing</span>
    </div>
  );
}

function MobileNavigation({ page, onNavigate, heading }: NavigationProps & { heading: RefObject<HTMLHeadingElement | null> }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 768px)');
    const closeOnResize = () => {
      if (phone.matches || (!drawer.current?.open && trigger.current !== document.activeElement)) return;
      returnFocus.current = false;
      drawer.current?.close();
      heading.current?.focus();
    };
    phone.addEventListener('change', closeOnResize);
    return () => phone.removeEventListener('change', closeOnResize);
  }, [heading]);

  function choose(next: Page) {
    returnFocus.current = next === page;
    drawer.current?.close();
    onNavigate(next);
  }

  return (
    <div className="mobile-navigation">
      <Button variant="icon" ref={trigger} aria-label="Open navigation menu" aria-expanded={open}
        aria-controls="navigation-drawer" onClick={() => {
          returnFocus.current = true;
          drawer.current?.showModal();
          setOpen(true);
        }}><Icon name="menu" /></Button>
      <dialog ref={drawer} id="navigation-drawer" className="navigation-drawer" aria-label="Navigation menu"
        onClose={() => {
          setOpen(false);
          if (returnFocus.current) trigger.current?.focus();
        }}>
        <div className="drawer-heading">
          <Brand />
          <Button variant="icon" aria-label="Close navigation menu" onClick={() => drawer.current?.close()}><Icon name="close" /></Button>
        </div>
        <Navigation page={page} onNavigate={choose} />
      </dialog>
    </div>
  );
}

export function AppShell({ page, source, onNavigate, children }: ShellProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef(page);

  useEffect(() => {
    if (page === previousPage.current) return;
    previousPage.current = page;
    heading.current?.focus();
  }, [page]);

  return (
    <div className="erp-shell">
      <a className="skip-link" href="#workspace">Skip to content</a>
      <aside className="erp-sidebar"><Brand /><Navigation page={page} onNavigate={onNavigate} /></aside>
      <div className="erp-workspace">
        <header className="erp-topbar">
          <MobileNavigation page={page} onNavigate={onNavigate} heading={heading} />
          <div className="topbar-heading">
            {page === 'product' && <Breadcrumb items={[{ label: 'Standard Costs', onSelect: () => onNavigate('standard') }, { label: 'Product Card' }]} />}
            <h1 ref={heading} tabIndex={-1}>{navigation.find(({ id }) => id === page)?.label}</h1>
          </div>
          <div className="topbar-source">
            <span aria-live="polite"><SourceBadge source={source} /></span>
            <InfoTip label="the product data source">{sources[source].description}</InfoTip>
          </div>
        </header>
        <main id="workspace" className="erp-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
