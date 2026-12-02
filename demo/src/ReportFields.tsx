import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { ActualMaterialLine, DailyReport, ScrapLine } from '../../src/engine/types';
import type { Issue } from '../../src/engine/validateReport';
import { reportIssueSection, reportSectionId, reportSectionLabels, type ReportIssueSection } from './reportPresentation';
import { Alert, Field } from './ui';

type SetReport = Dispatch<SetStateAction<DailyReport>>;
type OptionalQuantity = 'declaredAreaM2' | 'declaredMaterialKgTotal';
type EditableReportSection = Exclude<ReportIssueSection, 'status'>;

interface NumberFieldProps {
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
  step?: number;
}

export function NumberField({ label, value, onChange, step }: NumberFieldProps) {
  return (
    <Field label={label}>
      <input
        type="number"
        dir="ltr"
        step={step ?? 'any'}
        inputMode={step === 1 ? 'numeric' : 'decimal'}
        value={value !== undefined && Number.isFinite(value) ? value : ''}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </Field>
  );
}

interface FieldGroupProps {
  report: DailyReport;
  setReport: SetReport;
  disabled: boolean;
  issues: readonly Issue[];
}

export function ReportIssueList({ issues, section }: { issues: readonly Issue[]; section?: EditableReportSection }) {
  if (issues.length === 0) return null;
  const id = section === undefined ? undefined : `${reportSectionId(section)}-issues`;

  return (
    <ul id={id} className={section === undefined ? 'issue-list' : 'section-issues'}>
      {issues.map(({ code, severity, path, message }, index) => {
        const location = section === undefined ? reportIssueSection(path) : undefined;
        return (
          <li key={`${code}-${path}-${index}`}>
            <Alert tone={severity}>
              <strong>{severity === 'error' ? 'Error' : 'Warning'}</strong> {message}
              {location && <> <a href={`#${reportSectionId(location)}`}>{reportSectionLabels[location]}</a></>}
            </Alert>
          </li>
        );
      })}
    </ul>
  );
}

function ReportFieldset({ section, disabled, issues, children }: Pick<FieldGroupProps, 'disabled' | 'issues'> & {
  section: EditableReportSection;
  children: ReactNode;
}) {
  const sectionIssues = issues.filter(({ path }) => reportIssueSection(path) === section);
  const id = reportSectionId(section);

  return (
    <fieldset disabled={disabled} aria-describedby={sectionIssues.length === 0 ? undefined : `${id}-issues`}>
      <legend id={id} tabIndex={-1}>{reportSectionLabels[section]}</legend>
      {children}
      <ReportIssueList section={section} issues={sectionIssues} />
    </fieldset>
  );
}

function updateOptionalQuantity(setReport: SetReport, field: OptionalQuantity, value: number) {
  setReport((current) => {
    const next = { ...current };
    if (Number.isNaN(value)) delete next[field];
    else next[field] = value;
    return next;
  });
}

function ProductionFields({ report, setReport, disabled, issues }: FieldGroupProps) {
  function updateReport(patch: Partial<DailyReport>) {
    setReport((current) => ({ ...current, ...patch }));
  }

  return (
    <ReportFieldset section="production" disabled={disabled} issues={issues}>
      <div className="field-grid">
        <Field label="Report date">
          <input type="date" value={report.date} onChange={(event) => updateReport({ date: event.currentTarget.value })} />
        </Field>
        <NumberField label="Plates produced" value={report.plates} step={1} onChange={(plates) => updateReport({ plates })} />
        <NumberField label="Area per plate (m²)" value={report.areaPerPlateM2} onChange={(areaPerPlateM2) => updateReport({ areaPerPlateM2 })} />
        <NumberField label="Total plates for the day" value={report.dayTotalPlates} step={1} onChange={(dayTotalPlates) => updateReport({ dayTotalPlates })} />
        <NumberField label="Declared area (m²), optional" value={report.declaredAreaM2}
          onChange={(value) => updateOptionalQuantity(setReport, 'declaredAreaM2', value)} />
      </div>
      <Field label="Report notes">
        <textarea dir="auto" rows={2} value={report.notes} onChange={(event) => updateReport({ notes: event.currentTarget.value })} />
      </Field>
    </ReportFieldset>
  );
}

function MaterialFields({ report, setReport, disabled, issues }: FieldGroupProps) {
  function updateMaterial(index: number, patch: Partial<ActualMaterialLine>) {
    setReport((current) => ({
      ...current,
      materials: current.materials.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <ReportFieldset section="materials" disabled={disabled} issues={issues}>
      {report.materials.map(({ material, kg, comment }, index) => (
        <div className="field-grid" key={index}>
          <Field label="Material">
            <input dir="auto" value={material} onChange={(event) => updateMaterial(index, { material: event.currentTarget.value })} />
          </Field>
          <NumberField label="Quantity (kg)" value={kg} onChange={(value) => updateMaterial(index, { kg: value })} />
          <Field label="Comment" className="field-wide">
            <input dir="auto" value={comment ?? ''} onChange={(event) => updateMaterial(index, { comment: event.currentTarget.value })} />
          </Field>
        </div>
      ))}
      <NumberField label="Declared material total (kg), optional" value={report.declaredMaterialKgTotal}
        onChange={(value) => updateOptionalQuantity(setReport, 'declaredMaterialKgTotal', value)} />
    </ReportFieldset>
  );
}

function ScrapFields({ report, setReport, disabled, issues }: FieldGroupProps) {
  function updateScrap(index: number, patch: Partial<ScrapLine>) {
    setReport((current) => ({
      ...current,
      scrap: current.scrap.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <ReportFieldset section="scrap" disabled={disabled} issues={issues}>
      {report.scrap.map(({ qty, unit, reason }, index) => (
        <div className="field-grid" key={index}>
          <NumberField label="Scrap quantity" value={qty} onChange={(value) => updateScrap(index, { qty: value })} />
          <Field label="Scrap unit">
            <select value={unit ?? ''} onChange={(event) => {
              const value = event.currentTarget.value;
              updateScrap(index, { unit: value === 'plate' || value === 'm2' ? value : null });
            }}>
              <option value="">Choose a unit</option>
              <option value="plate">Plates</option>
              <option value="m2">m²</option>
            </select>
          </Field>
          <Field label="Scrap reason" className="field-wide">
            <input dir="auto" value={reason} onChange={(event) => updateScrap(index, { reason: event.currentTarget.value })} />
          </Field>
        </div>
      ))}
      {report.scrap.length === 0 && <p>No scrap recorded.</p>}
    </ReportFieldset>
  );
}

function DowntimeFields({ report, setReport, disabled, issues }: FieldGroupProps) {
  return (
    <ReportFieldset section="downtime" disabled={disabled} issues={issues}>
      <div className="field-grid">
        <NumberField label="Shift length (min)" value={report.shiftMin}
          onChange={(shiftMin) => setReport((current) => ({ ...current, shiftMin }))} />
        <NumberField label="Downtime (min)" value={report.downtimeMin}
          onChange={(downtimeMin) => setReport((current) => ({ ...current, downtimeMin }))} />
      </div>
    </ReportFieldset>
  );
}

export function ReportFields(props: FieldGroupProps) {
  return (
    <>
      <ProductionFields {...props} />
      <MaterialFields {...props} />
      <ScrapFields {...props} />
      <DowntimeFields {...props} />
    </>
  );
}
