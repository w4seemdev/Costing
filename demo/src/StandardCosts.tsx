import { useMemo, useState } from 'react';
import type { CostedProduct } from './catalog';
import { costBreakdown } from './costLabels';
import { searchAndSortProducts, type CatalogColumn, type CatalogSort } from './catalogTable';
import { money, quantity } from './format';
import { Icon } from './Icon';
import { Button, Card, DataTable, Field } from './ui';

interface StandardCostsProps {
  products: readonly CostedProduct[];
  linkedOverhead: boolean;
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
      <Button variant="quiet" className="sort-control" onClick={() => onSort(column)}>
        <span>{label}{column !== 'product' && <small>SAR/m²</small>}</span>
        <Icon name={direction === 'asc' ? 'sortUp' : direction === 'desc' ? 'sortDown' : 'sort'} />
      </Button>
    </th>
  );
}

function CostTable({ products, sort, onSort, onOpenProduct }: {
  products: readonly CostedProduct[]; sort: CatalogSort; onSort: (column: CatalogColumn) => void;
  onOpenProduct: (index: number) => void;
}) {
  return (
    <DataTable label="Standard costs by product" scrollClassName="standard-scroll" className="standard-table">
      <thead>
        <tr>
          <SortHeader column="product" label="Product" sort={sort} onSort={onSort} />
          {costBreakdown.map(([key, label]) => <SortHeader key={key} column={key} label={label} sort={sort} onSort={onSort} />)}
        </tr>
      </thead>
      <tbody>
        {products.map(({ product, cost, catalogIndex }) => (
          <tr key={catalogIndex} onClick={() => onOpenProduct(catalogIndex)}>
            <th scope="row" className="standard-product">
              <Button variant="quiet" className="standard-product-link" onClick={(event) => {
                event.stopPropagation();
                onOpenProduct(catalogIndex);
              }}>
                <span><bdi>{product.label}</bdi><small><bdi>{product.code}</bdi></small></span>
                <Icon name="forward" />
              </Button>
            </th>
            {cost === null ? <td colSpan={costBreakdown.length}>Standard cost unavailable.</td> : costBreakdown.map(([key]) => (
              <td className={key === 'totalCost' ? 'amount-cell total-cell' : 'amount-cell'} key={key}><bdi>{money(cost[key])}</bdi></td>
            ))}
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}

export function StandardCosts({ products, linkedOverhead, onLinkChange, onOpenProduct }: StandardCostsProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CatalogSort>({ column: 'product', direction: 'asc' });
  const results = useMemo(() => searchAndSortProducts(products, query, sort), [products, query, sort]);

  function changeSort(column: CatalogColumn) {
    setSort((current) => ({ column, direction: current.column === column && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  return (
    <Card className="standard-card">
      <div className="toolbar standard-toolbar">
        <Field label="Search products" className="standard-search">
          <span className="search-input">
            <Icon name="search" />
            <input type="search" placeholder="Name or code" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          </span>
        </Field>
        <label className="toggle-control">
          <input type="checkbox" checked={linkedOverhead} onChange={(event) => onLinkChange(event.currentTarget.checked)} />
          Link overhead to production
        </label>
      </div>
      <div className="toolbar">
        <p role="status">Showing {quantity(results.length)} of {quantity(products.length)} products</p>
        {query !== '' && <Button variant="quiet" onClick={() => setQuery('')}>Clear search</Button>}
      </div>
      {results.length === 0 ? (
        <p className="empty-state">{products.length === 0 ? 'No products are available.' : 'No products match'}</p>
      ) : <CostTable products={results} sort={sort} onSort={changeSort} onOpenProduct={onOpenProduct} />}
    </Card>
  );
}
