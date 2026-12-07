import type { MixProduct } from '../../src/import/mixFixture';
import { catalogActionCopy } from './content/status';
import type { CostedProduct } from './catalog';
import { states } from './content/states';
import { CostComposition } from './CostComposition';
import { costBreakdown, costTerms } from './costLabels';
import { costComposition } from './dashboardModel';
import { money, quantity } from './format';
import { TermHeading, TermLabel } from './GlossaryTip';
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
        {products.length === 0 && <p id="product-print-reason">{catalogActionCopy.print}</p>}
      </div>
    </div>
  );
}

function ProductOverview({ product, cost }: CostedProduct) {
  return (
    <Card className="product-overview">
      <h2><bdi>{product.label}</bdi> <span className="product-code"><bdi>{product.code}</bdi></span></h2>
      {product.description && <p><bdi>{product.description}</bdi></p>}
      {cost === null ? <ErrorState heading={states.standardCostMissing.title}>{states.standardCostMissing.description}</ErrorState> : (
        <dl className="metrics">
          <StatCard label={<TermLabel term="standardCost" />} value={money(cost.totalCost)} detail="SAR/m²" />
          <StatCard label={<TermLabel term="suggestedPrice" />} value={money(cost.price)} detail="SAR/m²" />
          <StatCard label={<TermLabel term="margin">Standard margin</TermLabel>} value={money(cost.margin)} detail="SAR/m²" />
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
        <p>The raw materials figure shows cost before waste. Standard cost uses materials with waste.</p>
        <Table label="Product cost breakdown">
          <thead><tr><th scope="col">Component</th><th scope="col" className="amount-cell"><TermLabel term="sar">SAR/m²</TermLabel></th></tr></thead>
          <tbody>
            {costBreakdown.map(([key, label]) => (
              <tr key={key}><th scope="row"><TermLabel term={costTerms[key]}>{label}</TermLabel></th><td className="amount-cell"><bdi>{money(cost[key])}</bdi></td></tr>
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
      <TermHeading term="recipe">Material recipe</TermHeading>
      {recipe.length === 0 ? <EmptyState heading={states.recipeEmpty.title}>{states.recipeEmpty.description}</EmptyState> : (
        <>
          <p><TermLabel term="yield">Face yield</TermLabel> <bdi>{faceYield === null ? '—' : quantity(faceYield)}</bdi> m² per mix · Back yield <bdi>{backYield === null ? '—' : quantity(backYield)}</bdi> m² per mix</p>
          <Table label="Material recipe for the selected product">
            <thead>
              <tr>
                <th scope="col">Material</th>
                <th scope="col" className="amount-cell"><TermLabel term="faceLayer">Face layer (kg per mix)</TermLabel></th>
                <th scope="col" className="amount-cell"><TermLabel term="backLayer">Back layer (kg per mix)</TermLabel></th>
                <th scope="col" className="amount-cell"><TermLabel term="standardMaterialPrice">Price (SAR/kg)</TermLabel></th>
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
      ) : <Card><EmptyState heading={states.catalogEmpty.title}>{states.catalogEmpty.description}</EmptyState></Card>}
    </div>
  );
}
