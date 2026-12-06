import type { DailyReport } from '../../src/engine/types';
import { states } from './content/states';
import { reversalStatusCopy } from './content/status';
import { quantity } from './format';
import { Icon } from './Icon';
import { Badge, Button, Card, EmptyState, Table } from './ui';

function ReversalQuantities({ report }: { report: DailyReport }) {
  const quantities = [
    ['Plates', quantity(report.plates)],
    ['Area per plate (m²)', quantity(report.areaPerPlateM2)],
    ['Total plates for the day', quantity(report.dayTotalPlates)],
    ['Shift duration (min)', quantity(report.shiftMin)],
    ['Downtime (min)', quantity(report.downtimeMin)],
    ['Declared area (m²)', report.declaredAreaM2 === undefined ? '—' : quantity(report.declaredAreaM2)],
    ['Declared material total (kg)', report.declaredMaterialKgTotal === undefined ? '—' : quantity(report.declaredMaterialKgTotal)],
  ] as const;
  return (
    <dl className="record-quantities">
      {quantities.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}
    </dl>
  );
}

function ReversalLines({ report }: { report: DailyReport }) {
  return (
    <>
      <h3>Reversed materials</h3>
      <Table label="Reversed materials">
        <thead><tr><th scope="col">Material</th><th scope="col" className="amount-cell">Quantity (kg)</th><th scope="col">Comment</th></tr></thead>
        <tbody>
          {report.materials.map(({ material, kg, comment }, index) => (
            <tr key={index}><th scope="row"><bdi>{material}</bdi></th><td className="amount-cell"><bdi>{quantity(kg)}</bdi></td><td dir="auto">{comment || '—'}</td></tr>
          ))}
        </tbody>
      </Table>
      <h3>Reversed scrap</h3>
      {report.scrap.length === 0 ? <EmptyState heading={states.reversalNoScrap.title}>{states.reversalNoScrap.description}</EmptyState> : (
        <Table label="Reversed scrap">
          <thead><tr><th scope="col" className="amount-cell">Quantity</th><th scope="col">Unit</th><th scope="col">Reason</th></tr></thead>
          <tbody>
            {report.scrap.map(({ qty, unit, reason }, index) => (
              <tr key={index}><td className="amount-cell"><bdi>{quantity(qty)}</bdi></td><td>{unit === 'm2' ? 'm²' : unit ?? '—'}</td><td dir="auto">{reason || '—'}</td></tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}

export function ReversalView({ report, onBack, onReset }: { report: DailyReport; onBack: () => void; onReset: () => void }) {
  return (
    <Card className="reversal-record">
      <div className="report-heading">
        <h2>Reversal entry <bdi>{report.id}</bdi></h2>
        <div className="report-heading-actions">
          <Badge tone="info">Read-only draft</Badge>
          <Button variant="secondary" className="screen-only" onClick={() => window.print()}><Icon name="print" /> Print report</Button>
          <Button variant="danger" className="screen-only" onClick={onReset}>Reset example</Button>
        </div>
      </div>
      <p>{reversalStatusCopy}</p>
      <p><bdi>{report.date}</bdi></p>
      <a className="reversal-link" href="#original-report" onClick={(event) => {
        event.preventDefault();
        onBack();
      }}><Icon name="back" /> Original report <bdi>{report.reverses}</bdi></a>
      <ReversalQuantities report={report} />
      <ReversalLines report={report} />
      {report.notes && <p dir="auto">{report.notes}</p>}
    </Card>
  );
}
