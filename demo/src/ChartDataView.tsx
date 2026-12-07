import { useId, useState, type ReactNode } from 'react';
import { Button, Table } from './ui';

interface ChartDataViewProps {
  label: string;
  summary: string;
  table: ReactNode;
  children: ReactNode;
}

export function ChartDataView({ label, summary, table, children }: ChartDataViewProps) {
  const viewId = useId();
  const [showTable, setShowTable] = useState(false);

  return (
    <section aria-label={label}>
      <div className="chart-view-controls">
        <Button variant="ghost" aria-controls={viewId} onClick={() => setShowTable((current) => !current)}>
          {showTable ? 'View as chart' : 'View as table'}
        </Button>
      </div>
      <div id={viewId}>
        {showTable ? table : (
          <>
            <span className="chart-image-summary" role="img" aria-label={summary} />
            {children}
          </>
        )}
      </div>
    </section>
  );
}

interface ChartTableProps {
  label: string;
  subject: string;
  columns: readonly { label: string; numeric?: boolean }[];
  rows: readonly { key: string | number; label: ReactNode; values: readonly ReactNode[] }[];
}

export function ChartTable({ label, subject, columns, rows }: ChartTableProps) {
  return (
    <Table label={label} density="compact">
      <thead>
        <tr>
          <th scope="col">{subject}</th>
          {columns.map(({ label, numeric }) => (
            <th key={label} scope="col" className={numeric ? 'amount-cell' : undefined}>{label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row">{row.label}</th>
            {columns.map(({ label, numeric }, index) => (
              <td key={label} className={numeric ? 'amount-cell' : undefined}>{row.values[index]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export function ChartMarkTip({ children }: { children: ReactNode }) {
  return <span className="chart-mark-detail" aria-hidden="true">{children}</span>;
}
