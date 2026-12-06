import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { isIsoDate } from '../../src/engine/guard';
import type { ActualMaterialLine, DailyReport, ScrapLine } from '../../src/engine/types';
import type { Issue } from '../../src/engine/validateReport';
import { FieldFeedback, NumberInput, type NumberInputs } from './NumberInput';
import { reportFieldId } from './reportNumbers';
import { reportIssueSection, reportSectionId, reportSectionLabels, type ReportIssueSection } from './reportPresentation';
import { Alert, FormField, Select } from './ui';

type SetReport = Dispatch<SetStateAction<DailyReport>>;
type EditableReportSection = Exclude<ReportIssueSection, 'status'>;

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
            <Alert tone={severity} heading={severity === 'error' ? 'Error' : 'Warning'}>
              {message}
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
        <FormField label={<span id={`${dateId}-label`}>Report date</span>}
          feedback={missingDate && <FieldFeedback id={`${dateId}-feedback`} issue={{ tone: 'error', message: 'Choose a report date.' }} />}>
          <input id={dateId} type="date" value={report.date} aria-invalid={missingDate || undefined}
            aria-labelledby={`${dateId}-label`}
            aria-describedby={missingDate ? `${dateId}-feedback` : undefined}
            onInput={(event) => updateReport({ date: event.currentTarget.value })}
            onChange={(event) => updateReport({ date: event.currentTarget.value })} />
        </FormField>
        <NumberInput label="Plates produced" path="plates" value={report.plates} numbers={numbers} />
        <NumberInput label="Area per plate (m²)" path="areaPerPlateM2" value={report.areaPerPlateM2} numbers={numbers} />
        <NumberInput label="Total plates for the day" path="dayTotalPlates" value={report.dayTotalPlates} numbers={numbers} />
        <NumberInput label="Declared area (m²), optional" path="declaredAreaM2" value={report.declaredAreaM2} numbers={numbers} />
      </div>
      <FormField label="Report notes">
        <textarea id={reportFieldId('notes')} dir="auto" rows={2} value={report.notes}
          onChange={(event) => updateReport({ notes: event.currentTarget.value })} />
      </FormField>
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
          <FormField label="Material">
            <input id={reportFieldId(`materials[${index}].material`)} dir="auto" value={material}
              onChange={(event) => updateMaterial(index, { material: event.currentTarget.value })} />
          </FormField>
          <NumberInput label="Quantity (kg)" path={`materials[${index}].kg`} value={kg} numbers={numbers} />
          <FormField label="Comment" className="field-wide">
            <input id={reportFieldId(`materials[${index}].comment`)} dir="auto" value={comment ?? ''}
              onChange={(event) => updateMaterial(index, { comment: event.currentTarget.value })} />
          </FormField>
        </div>
      ))}
      <NumberInput label="Declared material total (kg), optional" path="declaredMaterialKgTotal"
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
          <NumberInput label="Scrap quantity" path={`scrap[${index}].qty`} value={qty} numbers={numbers}
            {...(unit === null ? {} : { suffix: unit === 'plate' ? 'plates' : 'm²' })} />
          <FormField label="Scrap unit">
            <Select id={reportFieldId(`scrap[${index}].unit`)} value={unit ?? ''} onChange={(event) => {
              const value = event.currentTarget.value;
              updateScrap(index, { unit: value === 'plate' || value === 'm2' ? value : null });
            }}>
              <option value="">Choose a unit</option>
              <option value="plate">Plates</option>
              <option value="m2">m²</option>
            </Select>
          </FormField>
          <FormField label="Scrap reason" className="field-wide">
            <input id={reportFieldId(`scrap[${index}].reason`)} dir="auto" value={reason}
              onChange={(event) => updateScrap(index, { reason: event.currentTarget.value })} />
          </FormField>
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
        <NumberInput label="Shift length (min)" path="shiftMin" value={report.shiftMin} numbers={numbers} />
        <NumberInput label="Downtime (min)" path="downtimeMin" value={report.downtimeMin} numbers={numbers} />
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
