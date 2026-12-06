import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { isIsoDate } from '../../src/engine/guard';
import type { ActualMaterialLine, DailyReport, ScrapLine } from '../../src/engine/types';
import type { Issue } from '../../src/engine/validateReport';
import { parseReportNumber, reportFieldId, reportNumberRule, type NumberIssue, type ReportNumberDraft,
  type ReportNumberIssues, type ReportNumberPath } from './reportNumbers';
import { reportIssueSection, reportSectionId, reportSectionLabels, type ReportIssueSection } from './reportPresentation';
import { Alert, Field } from './ui';

type SetReport = Dispatch<SetStateAction<DailyReport>>;
type EditableReportSection = Exclude<ReportIssueSection, 'status'>;

export interface NumberInputs {
  draft: ReportNumberDraft;
  issues: ReportNumberIssues;
  onChange: (path: ReportNumberPath, value: string) => void;
}

interface NumberFieldProps {
  label: string;
  path: ReportNumberPath;
  value: number | undefined;
  numbers: NumberInputs;
}

function FieldFeedback({ id, issue }: { id: string; issue: NumberIssue }) {
  return <span id={id} className={`notice notice-${issue.tone} field-feedback`}>{issue.message}</span>;
}

export function NumberField({ label, path, value, numbers }: NumberFieldProps) {
  const id = reportFieldId(path);
  const text = numbers.draft[path] ?? String(value ?? '');
  const issue = numbers.issues[path];
  const rule = reportNumberRule(path);

  function normalize() {
    const parsed = parseReportNumber(text, rule);
    const normalized = parsed.kind === 'value' ? String(parsed.value) : parsed.kind === 'omitted' ? '' : text;
    if (normalized !== text) numbers.onChange(path, normalized);
  }

  return (
    <Field label={<span id={`${id}-label`}>{label}</span>}>
      <input
        id={id}
        type="text"
        className="number"
        dir="ltr"
        inputMode={rule === 'positive-integer' ? 'numeric' : 'decimal'}
        value={text}
        aria-labelledby={`${id}-label`}
        aria-invalid={issue !== undefined || undefined}
        aria-describedby={issue && `${id}-feedback`}
        onChange={(event) => numbers.onChange(path, event.currentTarget.value)}
        onBlur={normalize}
      />
      {issue && <FieldFeedback id={`${id}-feedback`} issue={issue} />}
    </Field>
  );
}

interface FieldGroupProps {
  report: DailyReport;
  setReport: SetReport;
  disabled: boolean;
  issues: readonly Issue[];
  numbers: NumberInputs;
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

function ProductionFields({ report, setReport, disabled, issues, numbers }: FieldGroupProps) {
  const dateId = reportFieldId('date');
  const missingDate = !isIsoDate(report.date);

  function updateReport(patch: Partial<DailyReport>) {
    setReport((current) => ({ ...current, ...patch }));
  }

  return (
    <ReportFieldset section="production" disabled={disabled} issues={issues}>
      <div className="field-grid">
        <Field label={<span id={`${dateId}-label`}>Report date</span>}>
          <input id={dateId} type="date" value={report.date} aria-invalid={missingDate || undefined}
            aria-labelledby={`${dateId}-label`}
            aria-describedby={missingDate ? `${dateId}-feedback` : undefined}
            onInput={(event) => updateReport({ date: event.currentTarget.value })}
            onChange={(event) => updateReport({ date: event.currentTarget.value })} />
          {missingDate && <FieldFeedback id={`${dateId}-feedback`} issue={{ tone: 'error', message: 'Choose a report date.' }} />}
        </Field>
        <NumberField label="Plates produced" path="plates" value={report.plates} numbers={numbers} />
        <NumberField label="Area per plate (m²)" path="areaPerPlateM2" value={report.areaPerPlateM2} numbers={numbers} />
        <NumberField label="Total plates for the day" path="dayTotalPlates" value={report.dayTotalPlates} numbers={numbers} />
        <NumberField label="Declared area (m²), optional" path="declaredAreaM2" value={report.declaredAreaM2} numbers={numbers} />
      </div>
      <Field label="Report notes">
        <textarea id={reportFieldId('notes')} dir="auto" rows={2} value={report.notes}
          onChange={(event) => updateReport({ notes: event.currentTarget.value })} />
      </Field>
    </ReportFieldset>
  );
}

function MaterialFields({ report, setReport, disabled, issues, numbers }: FieldGroupProps) {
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
            <input id={reportFieldId(`materials[${index}].material`)} dir="auto" value={material}
              onChange={(event) => updateMaterial(index, { material: event.currentTarget.value })} />
          </Field>
          <NumberField label="Quantity (kg)" path={`materials[${index}].kg`} value={kg} numbers={numbers} />
          <Field label="Comment" className="field-wide">
            <input id={reportFieldId(`materials[${index}].comment`)} dir="auto" value={comment ?? ''}
              onChange={(event) => updateMaterial(index, { comment: event.currentTarget.value })} />
          </Field>
        </div>
      ))}
      <NumberField label="Declared material total (kg), optional" path="declaredMaterialKgTotal"
        value={report.declaredMaterialKgTotal} numbers={numbers} />
    </ReportFieldset>
  );
}

function ScrapFields({ report, setReport, disabled, issues, numbers }: FieldGroupProps) {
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
          <NumberField label="Scrap quantity" path={`scrap[${index}].qty`} value={qty} numbers={numbers} />
          <Field label="Scrap unit">
            <select id={reportFieldId(`scrap[${index}].unit`)} value={unit ?? ''} onChange={(event) => {
              const value = event.currentTarget.value;
              updateScrap(index, { unit: value === 'plate' || value === 'm2' ? value : null });
            }}>
              <option value="">Choose a unit</option>
              <option value="plate">Plates</option>
              <option value="m2">m²</option>
            </select>
          </Field>
          <Field label="Scrap reason" className="field-wide">
            <input id={reportFieldId(`scrap[${index}].reason`)} dir="auto" value={reason}
              onChange={(event) => updateScrap(index, { reason: event.currentTarget.value })} />
          </Field>
        </div>
      ))}
      {report.scrap.length === 0 && <p>No scrap recorded.</p>}
    </ReportFieldset>
  );
}

function DowntimeFields({ report, disabled, issues, numbers }: FieldGroupProps) {
  return (
    <ReportFieldset section="downtime" disabled={disabled} issues={issues}>
      <div className="field-grid">
        <NumberField label="Shift length (min)" path="shiftMin" value={report.shiftMin} numbers={numbers} />
        <NumberField label="Downtime (min)" path="downtimeMin" value={report.downtimeMin} numbers={numbers} />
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
