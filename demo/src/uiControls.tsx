import { Button } from './ui';

interface SegmentedControlProps<Value extends string> {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}

export function SegmentedControl<Value extends string>({ label, options, value, onChange }: SegmentedControlProps<Value>) {
  return (
    <div className="segmented-control" role="group" aria-label={label}>
      {options.map((option) => (
        <Button variant="ghost" className="segmented-option" key={option.value} aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}>
          {option.label}
        </Button>
      ))}
    </div>
  );
}

const stepStates = { complete: 'Complete', current: 'Current', upcoming: 'Upcoming' } as const;

interface StepperProps {
  label: string;
  id?: string;
  steps: readonly { label: string; state: keyof typeof stepStates }[];
}

export function Stepper({ label, id, steps }: StepperProps) {
  return (
    <ol className="report-status" aria-label={label} id={id} tabIndex={id === undefined ? undefined : -1}>
      {steps.map((step) => (
        <li className={`report-step${step.state === 'complete' ? ' is-complete' : ''}`} key={step.label}
          aria-current={step.state === 'current' ? 'step' : undefined}>
          <span>{step.label}</span>
          <span className="report-step-state">{stepStates[step.state]}</span>
        </li>
      ))}
    </ol>
  );
}

interface BreadcrumbItem {
  label: string;
  onSelect?: () => void;
}

export function Breadcrumb({ items }: { items: readonly BreadcrumbItem[] }) {
  if (items.length === 0) return null;
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <ol>
        {items.map(({ label, onSelect }, index) => (
          <li key={`${index}-${label}`}>
            {index === items.length - 1 ? <span className="breadcrumb-current" aria-current="page">{label}</span>
              : onSelect ? <Button variant="ghost" className="breadcrumb-link" onClick={onSelect}>{label}</Button>
                : <span>{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
