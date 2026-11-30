import type { Dispatch, SetStateAction } from 'react';
import type { ActualMaterialLine, DailyReport, ScrapLine } from '../../src/engine/types';

type SetReport = Dispatch<SetStateAction<DailyReport>>;
type OptionalQuantity = 'declaredAreaM2' | 'declaredMaterialKgTotal';

interface NumberFieldProps {
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
  step?: number;
}

export function NumberField({ label, value, onChange, step }: NumberFieldProps) {
  return (
    <label>
      {label}
      <input
        type="number"
        dir="ltr"
        step={step ?? 'any'}
        inputMode={step === 1 ? 'numeric' : 'decimal'}
        value={value !== undefined && Number.isFinite(value) ? value : ''}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

interface FieldGroupProps {
  report: DailyReport;
  setReport: SetReport;
  disabled: boolean;
}

function ProductionFields({ report, setReport, disabled }: FieldGroupProps) {
  function updateReport(patch: Partial<DailyReport>) {
    setReport((current) => ({ ...current, ...patch }));
  }

  function updateOptionalQuantity(field: OptionalQuantity, value: number) {
    setReport((current) => {
      const next = { ...current };
      if (Number.isNaN(value)) delete next[field];
      else next[field] = value;
      return next;
    });
  }

  return (
    <fieldset disabled={disabled}>
      <legend>بيانات الوردية</legend>
      <div className="field-grid">
        <label>
          تاريخ التقرير
          <input type="date" value={report.date} onChange={(event) => updateReport({ date: event.currentTarget.value })} />
        </label>
        <NumberField label="عدد الألواح" value={report.plates} step={1} onChange={(plates) => updateReport({ plates })} />
        <NumberField label="مساحة اللوح (م²)" value={report.areaPerPlateM2} onChange={(areaPerPlateM2) => updateReport({ areaPerPlateM2 })} />
        <NumberField label="مجموع ألواح اليوم" value={report.dayTotalPlates} step={1} onChange={(dayTotalPlates) => updateReport({ dayTotalPlates })} />
        <NumberField label="مدة الوردية (دقيقة)" value={report.shiftMin} onChange={(shiftMin) => updateReport({ shiftMin })} />
        <NumberField label="التوقف (دقيقة)" value={report.downtimeMin} onChange={(downtimeMin) => updateReport({ downtimeMin })} />
        <NumberField label="المساحة المعلنة (م²) — اختياري" value={report.declaredAreaM2} onChange={(value) => updateOptionalQuantity('declaredAreaM2', value)} />
        <NumberField label="مجموع المواد المعلن (كغ) — اختياري" value={report.declaredMaterialKgTotal} onChange={(value) => updateOptionalQuantity('declaredMaterialKgTotal', value)} />
      </div>
      <label>
        ملاحظات التقرير
        <textarea rows={2} value={report.notes} onChange={(event) => updateReport({ notes: event.currentTarget.value })} />
      </label>
    </fieldset>
  );
}

function MaterialFields({ report, setReport, disabled }: FieldGroupProps) {
  function updateMaterial(index: number, patch: Partial<ActualMaterialLine>) {
    setReport((current) => ({
      ...current,
      materials: current.materials.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <fieldset disabled={disabled}>
      <legend>المواد المستخدمة</legend>
      {report.materials.map(({ material, kg, comment }, index) => (
        <div className="field-grid" key={index}>
          <label>
            المادة
            <input value={material} onChange={(event) => updateMaterial(index, { material: event.currentTarget.value })} />
          </label>
          <NumberField label="الكمية (كغ)" value={kg} onChange={(value) => updateMaterial(index, { kg: value })} />
          <label>
            تعليق
            <input value={comment ?? ''} onChange={(event) => updateMaterial(index, { comment: event.currentTarget.value })} />
          </label>
        </div>
      ))}
    </fieldset>
  );
}

function ScrapFields({ report, setReport, disabled }: FieldGroupProps) {
  function updateScrap(index: number, patch: Partial<ScrapLine>) {
    setReport((current) => ({
      ...current,
      scrap: current.scrap.map((line, i) => i === index ? { ...line, ...patch } : line),
    }));
  }

  return (
    <fieldset disabled={disabled}>
      <legend>الهالك</legend>
      {report.scrap.map(({ qty, unit, reason }, index) => (
        <div className="field-grid" key={index}>
          <NumberField label="كمية الهالك" value={qty} onChange={(value) => updateScrap(index, { qty: value })} />
          <label>
            وحدة الهالك
            <select value={unit ?? ''} onChange={(event) => {
              const value = event.currentTarget.value;
              updateScrap(index, { unit: value === 'plate' || value === 'm2' ? value : null });
            }}>
              <option value="">اختر الوحدة</option>
              <option value="plate">لوح</option>
              <option value="m2">م²</option>
            </select>
          </label>
          <label>
            سبب الهالك
            <input value={reason} onChange={(event) => updateScrap(index, { reason: event.currentTarget.value })} />
          </label>
        </div>
      ))}
      {report.scrap.length === 0 && <p>لا يوجد هالك مسجل.</p>}
    </fieldset>
  );
}

export function ReportFields(props: FieldGroupProps) {
  return (
    <>
      <ProductionFields {...props} />
      <MaterialFields {...props} />
      <ScrapFields {...props} />
    </>
  );
}
