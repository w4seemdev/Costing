import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Badge } from './ui';

const navigation = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'standard', label: 'Standard Costs' },
  { id: 'product', label: 'Product Card' },
  { id: 'daily', label: 'Daily Report' },
] as const;

export type Page = (typeof navigation)[number]['id'];
export type CatalogSource = 'loading' | 'sample' | 'local';

const sourceLabel = {
  loading: 'Loading product data',
  sample: 'Sample data (invented)',
  local: 'Local product data',
};

interface ShellProps {
  page: Page;
  source: CatalogSource;
  onNavigate: (page: Page) => void;
  children: ReactNode;
}

function SideNavigation({ page, onNavigate }: Pick<ShellProps, 'page' | 'onNavigate'>) {
  return (
    <aside className="erp-sidebar">
      <div className="erp-brand">
        <span className="erp-mark"><Icon name="brand" /></span>
        <span className="erp-brand-label">Production Costing</span>
      </div>
      <nav className="erp-nav" aria-label="Primary navigation">
        {navigation.map(({ id, label }) => (
          <button key={id} type="button" aria-current={page === id ? 'page' : undefined}
            aria-label={label} title={label} onClick={() => onNavigate(id)}>
            <Icon name={id} />
            <span className="erp-nav-label">{label}</span>
          </button>
        ))}
      </nav>
    </aside>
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
      <SideNavigation page={page} onNavigate={onNavigate} />
      <div className="erp-workspace">
        <header className="erp-topbar">
          <h1 ref={heading} tabIndex={-1}>{navigation.find(({ id }) => id === page)?.label}</h1>
          <Badge tone={source === 'sample' ? 'warning' : 'info'} role="status">{sourceLabel[source]}</Badge>
        </header>
        <main id="workspace" className="erp-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
