import type { MixProduct } from '../../src/import/mixFixture';
import type { CostedProduct } from './catalog';
import { CostComposition } from './CostComposition';
import { costBreakdown } from './costLabels';
import { costComposition } from './dashboardModel';
import { money, quantity } from './format';
import { Icon } from './Icon';
import { Button, Card, EmptyState, ErrorState, FormField, Select, StatCard, Table } from './ui';

interface ProductCardProps {
  products: readonly CostedProduct[];
  index: number;
  onSelect: (index: number) => void;
  onBack: () => void;
}

function ProductToolbar({ products, index, onSelect, onBack }: ProductCardProps) {
  return (
    <div className="toolbar product-actions">
      <Button variant="secondary" onClick={onBack}><Icon name="back" /> Back to Standard Costs</Button>
      <div className="product-tools">
        {products.length > 0 && (
          <FormField label="Product">
            <Select value={index} onChange={(event) => onSelect(Number(event.currentTarget.value))}>
              {products.map(({ product, catalogIndex }) => (
                <option key={catalogIndex} value={catalogIndex}>
                  {`\u2068${product.label}\u2069 · \u2068${product.code}\u2069`}
                </option>
              ))}
            </Select>
          </FormField>
        )}
        <Button variant="secondary" onClick={() => window.print()} disabled={products.length === 0}
          aria-describedby={products.length === 0 ? 'product-print-reason' : undefined}><Icon name="print" /> Print</Button>
        {products.length === 0 && <p id="product-print-reason">Choose a product before printing a card.</p>}
      </div>
    </div>
  );
}

function ProductOverview({ product, cost }: CostedProduct) {
  return (
    <Card className="product-overview">
      <h2><bdi>{product.label}</bdi> <span className="product-code"><bdi>{product.code}</bdi></span></h2>
      {product.description && <p><bdi>{product.description}</bdi></p>}
      {cost === null ? <ErrorState heading="Standard cost unavailable">Review the recipe or select another product to compare costs.</ErrorState> : (
        <dl className="metrics">
          <StatCard label="Standard cost" value={money(cost.totalCost)} detail="SAR/m²" />
          <StatCard label="Suggested price" value={money(cost.price)} detail="SAR/m²" />
          <StatCard label="Standard margin" value={money(cost.margin)} detail="SAR/m²" />
        </dl>
      )}
    </Card>
  );
}

function Breakdown({ cost }: Pick<CostedProduct, 'cost'>) {
  if (cost === null) return null;

  return (
    <div className="product-grid">
      <Card>
        <div className="section-heading"><h2>Cost composition</h2><p>SAR/m²</p></div>
        <CostComposition segments={costComposition([cost])} />
      </Card>
      <Card>
        <h2>Cost breakdown</h2>
        <p>The raw materials figure shows cost before waste. Total cost uses materials with waste.</p>
        <Table label="Product cost breakdown">
          <thead><tr><th scope="col">Component</th><th scope="col" className="amount-cell">SAR/m²</th></tr></thead>
          <tbody>
            {costBreakdown.map(([key, label]) => (
              <tr key={key}><th scope="row">{label}</th><td className="amount-cell"><bdi>{money(cost[key])}</bdi></td></tr>
            ))}
          </tbody>
        </Table>
        <p>Figures are rounded for display.</p>
      </Card>
    </div>
  );
}

function Recipe({ recipe, faceYield, backYield }: MixProduct) {
  return (
    <Card>
      <h2>Material recipe</h2>
      {recipe.length === 0 ? <p className="empty-state">No recipe materials were supplied.</p> : (
        <>
          <p>Face yield <bdi>{faceYield === null ? '—' : quantity(faceYield)}</bdi> m² per mix · Back yield <bdi>{backYield === null ? '—' : quantity(backYield)}</bdi> m² per mix</p>
          <Table label="Material recipe for the selected product">
            <thead>
              <tr>
                <th scope="col">Material</th>
                <th scope="col" className="amount-cell">Face layer (kg per mix)</th>
                <th scope="col" className="amount-cell">Back layer (kg per mix)</th>
                <th scope="col" className="amount-cell">Price (SAR/kg)</th>
              </tr>
            </thead>
            <tbody>
              {recipe.map(({ row, name, faceKg, backKg, pricePerKg }, index) => (
                <tr key={`${row}-${index}`}>
                  <th scope="row" className="recipe-name"><bdi>{name}</bdi></th>
                  <td className="amount-cell"><bdi>{faceKg === null ? '—' : quantity(faceKg)}</bdi></td>
                  <td className="amount-cell"><bdi>{backKg === null ? '—' : quantity(backKg)}</bdi></td>
                  <td className="amount-cell"><bdi>{pricePerKg === null ? '—' : money(pricePerKg)}</bdi></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
    </Card>
  );
}

export function ProductCard(props: ProductCardProps) {
  const selected = props.products[props.index];
  return (
    <div className="screen-stack product-view">
      <ProductToolbar {...props} />
      {selected ? (
        <>
          <ProductOverview {...selected} />
          <Breakdown cost={selected.cost} />
          <Recipe {...selected.product} />
        </>
      ) : <Card><EmptyState heading="No products are available">Load product data to view a cost card.</EmptyState></Card>}
    </div>
  );
}
