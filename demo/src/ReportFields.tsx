import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { ActualMaterialLine, DailyReport, ScrapLine } from '../../src/engine/types';
import { states } from './content/states';
import { NumberInput, type NumberInputs } from './NumberInput';
import { feedbackForField, type ReportFeedback } from './reportFeedback';
import { reportSectionId, reportSectionLabels, type ReportIssueSection } from './reportPresentation';
import { ConnectedReportField, InlineReportFeedback } from './ReportValidationFeedback';
import { EmptyState, Select } from './ui';

type SetReport = Dispatch<SetStateAction<DailyReport>>;
type EditableReportSection = Exclude<ReportIssueSection, 'status'>;

interface FieldGroupProps {
  report: DailyReport;
  setReport: SetReport;
  disabled: boolean;
  feedback: readonly ReportFeedback[];
  numbers: NumberInputs;
}

function ReportFieldset({ section, disabled, feedback, children }: Pick<FieldGroupProps, 'disabled' | 'feedback'> & {
  section: EditableReportSection;
  children: ReactNode;
}) {
  const sectionIssues = feedbackForField(feedback, section);
  const id = reportSectionId(section);

  return (
    <fieldset disabled={disabled} aria-describedby={sectionIssues.length === 0 ? undefined : `${id}-issues`}>
      <legend id={id} tabIndex={-1}>{reportSectionLabels[section]}</legend>
      {children}
      {sectionIssues.length > 0 && <InlineReportFeedback id={`${id}-issues`} feedback={sectionIssues} />}
    </fieldset>
  );
}

function ProductionFields({ report, setReport, disabled, feedback, numbers }: FieldGroupProps) {
  function updateReport(patch: Partial<DailyReport>) {
    setReport((current) => ({ ...current, ...patch }));
  }

  return (
    <ReportFieldset section="production" disabled={disabled} feedback={feedback}>
      <div className="field-grid">
        <ConnectedReportField path="date" label="Report date" helper="Use the production date to match material prices."
          feedback={feedbackForField(feedback, 'date')}>
          {(control) => <input {...control} type="date" value={report.date}
            onInput={(event) => updateReport({ date: event.currentTarget.value })}
            onChange={(event) => updateReport({ date: event.currentTarget.value })} />}
        </ConnectedReportField>
        <NumberInput label="Plates produced" path="plates" value={report.plates} numbers={numbers} term="plate"
          helper="Enter the whole number of plates produced for this product." />
        <NumberInput label="Area per plate (m²)" path="areaPerPlateM2" value={report.areaPerPlateM2} numbers={numbers}
          helper="Enter the production area on a single plate." />
        <NumberInput label="Total plates for the day" path="dayTotalPlates" value={report.dayTotalPlates} numbers={numbers}
          helper="Include plates for every product in the daily total." />
        <NumberInput label="Declared area (m²), optional" path="declaredAreaM2" value={report.declaredAreaM2} numbers={numbers}
          helper="Use this only to compare with an area you recorded separately." />
      </div>
      <ConnectedReportField path="notes" label="Report notes">
        {(control) => <textarea {...control} dir="auto" rows={2} value={report.notes}
          onChange={(event) => updateReport({ notes: event.currentTarget.value })} />}
      </ConnectedReportField>
    </ReportFieldset>
  );
}

function rowLabel(label: string, index: number, material?: string) {
  return <>{label}<span className="report-control-context">{material?.trim() ? <> for <bdi>{material}</bdi></> : `, row ${index + 1}`}</span></>;
}

function MaterialFields({ report, setReport, disabled, feedback, numbers }: FieldGroupProps) {
  function updateMaterial(index: number, patch: Partial<ActualMaterialLine>) {
    setReport((current) => ({
      ...current,
      materials: current.materials.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <ReportFieldset section="materials" disabled={disabled} feedback={feedback}>
      {report.materials.map(({ material, kg, comment }, index) => (
        <div className="field-grid" key={index}>
          <ConnectedReportField path={`materials[${index}].material`} label={rowLabel('Material name', index)}
            feedback={feedbackForField(feedback, `materials[${index}].material`)}>
            {(control) => <input {...control} dir="auto" value={material}
              onChange={(event) => updateMaterial(index, { material: event.currentTarget.value })} />}
          </ConnectedReportField>
          <NumberInput label={rowLabel('Quantity (kg)', index, material)} path={`materials[${index}].kg`}
            value={kg} numbers={numbers} helper="Enter the kilograms used. Enter zero if none was used." />
          <ConnectedReportField path={`materials[${index}].comment`} label={rowLabel('Comment', index, material)} className="field-wide"
            helper="Explain any material usage difference flagged by validation."
            feedback={feedbackForField(feedback, `materials[${index}].comment`)}>
            {(control) => <input {...control} dir="auto" value={comment ?? ''}
              onChange={(event) => updateMaterial(index, { comment: event.currentTarget.value })} />}
          </ConnectedReportField>
        </div>
      ))}
      <NumberInput label="Declared material total (kg), optional" path="declaredMaterialKgTotal"
        value={report.declaredMaterialKgTotal} numbers={numbers} helper="Enter this total only if it was recorded separately." />
    </ReportFieldset>
  );
}

function ScrapFields({ report, setReport, disabled, feedback, numbers }: FieldGroupProps) {
  function updateScrap(index: number, patch: Partial<ScrapLine>) {
    setReport((current) => ({
      ...current,
      scrap: current.scrap.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <ReportFieldset section="scrap" disabled={disabled} feedback={feedback}>
      {report.scrap.map(({ qty, unit, reason }, index) => (
        <div className="field-grid" key={index}>
          <NumberInput label={rowLabel('Scrap quantity', index)} path={`scrap[${index}].qty`} value={qty} numbers={numbers}
            term="scrap" helper="Enter the amount in the selected scrap unit."
            {...(unit === null ? {} : { suffix: unit === 'plate' ? 'plates' : 'm²' })} />
          <ConnectedReportField path={`scrap[${index}].unit`} label={rowLabel('Scrap unit', index)}
            feedback={feedbackForField(feedback, `scrap[${index}].unit`)}>
            {(control) => <Select {...control} value={unit ?? ''} onChange={(event) => {
              const value = event.currentTarget.value;
              updateScrap(index, { unit: value === 'plate' || value === 'm2' ? value : null });
            }}>
              <option value="">Choose a unit</option>
              <option value="plate">Plates</option>
              <option value="m2">m²</option>
            </Select>}
          </ConnectedReportField>
          <ConnectedReportField path={`scrap[${index}].reason`} label={rowLabel('Scrap reason', index)} className="field-wide"
            feedback={feedbackForField(feedback, `scrap[${index}].reason`)}>
            {(control) => <input {...control} dir="auto" value={reason}
              onChange={(event) => updateScrap(index, { reason: event.currentTarget.value })} />}
          </ConnectedReportField>
        </div>
      ))}
      {report.scrap.length === 0 && <EmptyState heading={states.reportNoScrap.title}>{states.reportNoScrap.description}</EmptyState>}
    </ReportFieldset>
  );
}

function DowntimeFields({ report, disabled, feedback, numbers }: FieldGroupProps) {
  return (
    <ReportFieldset section="downtime" disabled={disabled} feedback={feedback}>
      <div className="field-grid">
        <NumberInput label="Shift length (min)" path="shiftMin" value={report.shiftMin} numbers={numbers}
          helper="Enter the full duration of the production shift." />
        <NumberInput label="Downtime (min)" path="downtimeMin" value={report.downtimeMin} numbers={numbers}
          term="downtime" helper="Enter the minutes production stopped. Enter zero if there were no stops." />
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
