import { useMemo, useState } from 'react';
import type { CostedProduct } from './catalog';
import { states } from './content/states';
import { costBreakdown, costTerms } from './costLabels';
import { searchAndSortProducts, type CatalogColumn, type CatalogSort } from './catalogTable';
import { money, quantity } from './format';
import { GlossaryTip } from './GlossaryTip';
import { Icon } from './Icon';
import { Button, Card, EmptyState, SearchInput, Table } from './ui';

interface StandardCostsProps {
  products: readonly CostedProduct[];
  linkedOverhead: boolean;
  activeIndex: number;
  onLinkChange: (enabled: boolean) => void;
  onOpenProduct: (index: number) => void;
}

function SortHeader({ column, label, sort, onSort }: {
  column: CatalogColumn; label: string; sort: CatalogSort; onSort: (column: CatalogColumn) => void;
}) {
  const direction = sort.column === column ? sort.direction : null;
  return (
    <th scope="col" className={column === 'product' ? 'standard-product' : 'amount-cell'}
      aria-sort={direction === null ? undefined : direction === 'asc' ? 'ascending' : 'descending'}>
      <div className="cost-sort-label">
        <Button variant="ghost" className="sort-control" onClick={() => onSort(column)}>
          <span>{label}{column !== 'product' && <small>SAR/m²</small>}</span>
          <Icon name={direction === 'asc' ? 'sortUp' : direction === 'desc' ? 'sortDown' : 'sort'} />
        </Button>
        {column !== 'product' && <GlossaryTip term={costTerms[column]} />}
      </div>
    </th>
  );
}

function CostTable({ products, sort, onSort, onOpenProduct, activeIndex }: {
  products: readonly CostedProduct[]; sort: CatalogSort; onSort: (column: CatalogColumn) => void;
  onOpenProduct: (index: number) => void; activeIndex: number;
}) {
  return (
    <Table label="Standard costs by product" scrollClassName="standard-scroll" className="standard-table" density="compact">
      <thead>
        <tr>
          <SortHeader column="product" label="Product" sort={sort} onSort={onSort} />
          {costBreakdown.map(([key, label]) => <SortHeader key={key} column={key} label={label} sort={sort} onSort={onSort} />)}
        </tr>
      </thead>
      <tbody>
        {products.map(({ product, cost, catalogIndex }) => (
          <tr key={catalogIndex} className={catalogIndex === activeIndex ? 'is-selected' : undefined} onClick={() => onOpenProduct(catalogIndex)}>
            <th scope="row" className="standard-product">
              <Button variant="ghost" className="standard-product-link" aria-current={catalogIndex === activeIndex || undefined} onClick={(event) => {
                event.stopPropagation();
                onOpenProduct(catalogIndex);
              }}>
                <span><bdi>{product.label}</bdi><small><bdi>{product.code}</bdi></small></span>
                <Icon name="forward" />
              </Button>
            </th>
            {cost === null ? <td colSpan={costBreakdown.length}>
              <strong>{states.standardCostMissing.title}.</strong> {states.standardCostMissing.description}
            </td> : costBreakdown.map(([key]) => (
              <td className={key === 'totalCost' ? 'amount-cell total-cell' : 'amount-cell'} key={key}><bdi>{money(cost[key])}</bdi></td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function StandardCosts({ products, linkedOverhead, onLinkChange, onOpenProduct, activeIndex }: StandardCostsProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CatalogSort>({ column: 'product', direction: 'asc' });
  const results = useMemo(() => searchAndSortProducts(products, query, sort), [products, query, sort]);

  function changeSort(column: CatalogColumn) {
    setSort((current) => ({ column, direction: current.column === column && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  function clearSearch() {
    setQuery('');
    document.getElementById('standard-search')?.focus();
  }

  return (
    <Card className="standard-card">
      <div className="toolbar standard-toolbar">
        <div className="standard-search">
          <SearchInput id="standard-search" label="Search products" placeholder="Name or code" value={query}
            onChange={(event) => setQuery(event.currentTarget.value)} />
        </div>
        <div className="term-label">
          <label className="toggle-control">
            <input type="checkbox" checked={linkedOverhead} onChange={(event) => onLinkChange(event.currentTarget.checked)} />
            Link overhead to production
          </label>
          <GlossaryTip term="linkedOverhead" />
        </div>
      </div>
      <div className="toolbar">
        <p role="status">Showing {quantity(results.length)} of {quantity(products.length)} products</p>
        {query !== '' && results.length > 0 && <Button variant="ghost" onClick={clearSearch}>Clear search</Button>}
      </div>
      {results.length === 0 ? (
        products.length === 0
          ? <EmptyState heading={states.catalogEmpty.title}>{states.catalogEmpty.description}</EmptyState>
          : <EmptyState heading={states.standardSearchEmpty.title} action={<Button variant="ghost" onClick={clearSearch}>Clear search</Button>}>
              {states.standardSearchEmpty.description}
            </EmptyState>
      ) : <CostTable products={results} sort={sort} onSort={changeSort} onOpenProduct={onOpenProduct} activeIndex={activeIndex} />}
    </Card>
  );
}
