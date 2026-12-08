import { useCallback, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { Button } from './ui';

function positionTooltip(anchor: HTMLElement, tooltip: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const { width, height } = tooltip.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const left = rect.left + (rect.width - width) / 2;
  const below = clientHeight - rect.bottom;
  const top = below >= height || below >= rect.top ? rect.bottom : rect.top - height;

  tooltip.style.left = `clamp(var(--space-3), ${left}px, calc(${clientWidth - width}px - var(--space-3)))`;
  tooltip.style.top = `clamp(var(--space-3), ${top}px, calc(${clientHeight - height}px - var(--space-3)))`;
}

function containsTarget(target: EventTarget | null, anchor: HTMLElement | null, tooltip: HTMLElement | null): boolean {
  return target instanceof Node && Boolean(anchor?.contains(target) || tooltip?.contains(target));
}

function useOpenTooltip(
  open: boolean,
  anchor: RefObject<HTMLSpanElement | null>,
  tooltip: RefObject<HTMLDivElement | null>,
  dismiss: () => void,
) {
  useLayoutEffect(() => {
    const trigger = anchor.current;
    const content = tooltip.current;
    if (!open || trigger === null || content === null) return;

    const updatePosition = () => {
      if (trigger.getClientRects().length === 0) dismiss();
      else positionTooltip(trigger, content);
    };

    function keyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') dismiss();
    }

    function pointerDown(event: globalThis.PointerEvent) {
      if (!containsTarget(event.target, anchor.current, tooltip.current)) dismiss();
    }

    updatePosition();
    const layout = new ResizeObserver(updatePosition);
    layout.observe(trigger);
    layout.observe(content);
    // Close once the trigger is scrolled out of view (page or a scroll container such as a table).
    const visibility = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting === false) dismiss();
    });
    visibility.observe(trigger);
    document.addEventListener('keydown', keyDown);
    document.addEventListener('pointerdown', pointerDown, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      layout.disconnect();
      visibility.disconnect();
      document.removeEventListener('keydown', keyDown);
      document.removeEventListener('pointerdown', pointerDown, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, anchor, tooltip, dismiss]);
}

function useInfoTip() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const hovered = useRef(false);
  const pinned = useRef(false);
  const dismiss = useCallback(() => {
    hovered.current = false;
    pinned.current = false;
    setOpen(false);
  }, []);

  useOpenTooltip(open, anchor, tooltip, dismiss);

  function pointerEnter(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    hovered.current = true;
    setOpen(true);
  }

  function pointerLeave(event: PointerEvent) {
    if (event.pointerType === 'touch' || containsTarget(event.relatedTarget, anchor.current, tooltip.current)) return;
    hovered.current = false;
    if (!pinned.current && !anchor.current?.contains(document.activeElement)) setOpen(false);
  }

  function blur() {
    pinned.current = false;
    if (!hovered.current) setOpen(false);
  }

  function click() {
    if (pinned.current) dismiss();
    else {
      pinned.current = true;
      setOpen(true);
    }
  }

  return { open, anchor, tooltip, pointerEnter, pointerLeave, focus: () => setOpen(true), blur, click };
}

export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const tip = useInfoTip();

  return (
    <span className="info-tip" ref={tip.anchor} onPointerEnter={tip.pointerEnter} onPointerLeave={tip.pointerLeave}>
      <Button variant="icon" className="info-tip-trigger" aria-label={`About ${label}`} aria-describedby={tip.open ? id : undefined}
        onFocus={tip.focus} onBlur={tip.blur} onClick={tip.click}>
        <Icon name="info" />
      </Button>
      {tip.open && createPortal(
        <div className="info-tip-content" id={id} role="tooltip" ref={tip.tooltip}>
          {children}
        </div>,
        document.body,
      )}
    </span>
  );
}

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
