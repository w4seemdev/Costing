import type { ComponentPropsWithoutRef, ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from './Icon';

interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';
  loading?: boolean;
}

export function Button({
  variant = 'primary', type = 'button', className = '', disabled, loading = false, children, ...props
}: ButtonProps) {
  return (
    <button {...props} type={type} className={`button button-${variant} ${className}`}
      aria-busy={loading || undefined} disabled={disabled || loading}>
      {loading && <span className="button-progress" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ className = '', ...props }: ComponentPropsWithoutRef<'section'>) {
  return <section {...props} className={`panel ${className}`} />;
}

interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  caption?: ReactNode;
  source?: ReactNode;
  tone?: 'neutral' | 'favorable' | 'unfavorable';
  className?: string;
}

export function StatCard({ label, value, detail, caption, source, tone = 'neutral', className = '' }: StatCardProps) {
  return (
    <div className={`metric metric-${tone} ${className}`}>
      <dt>{label}</dt>
      <dd>
        <bdi className="metric-value">{value}</bdi>
        {detail !== undefined && <span className="metric-detail">{detail}</span>}
        {caption !== undefined && <span className="metric-caption">{caption}</span>}
        {source !== undefined && <span className="metric-source">{source}</span>}
      </dd>
    </div>
  );
}

interface TableProps extends ComponentPropsWithoutRef<'table'> {
  label: string;
  scrollClassName?: string;
  density?: 'normal' | 'compact';
}

export function Table({ label, scrollClassName = '', density = 'normal', ...props }: TableProps) {
  return (
    <div className={`table-scroll ${scrollClassName}`} data-density={density} tabIndex={0} role="region" aria-label={label}>
      <table aria-label={label} {...props} />
    </div>
  );
}

interface BadgeProps extends ComponentPropsWithoutRef<'span'> {
  tone?: 'neutral' | 'info' | 'warning' | 'favorable' | 'unfavorable';
}

export function Badge({ tone = 'neutral', className = '', ...props }: BadgeProps) {
  return <span {...props} className={`badge badge-${tone} ${className}`} />;
}

const alertLabel = { info: 'Information', error: 'Action required', warning: 'Review needed', success: 'Ready' } as const;

interface AlertProps extends ComponentPropsWithoutRef<'div'> {
  tone?: keyof typeof alertLabel;
  heading?: ReactNode;
}

export function Alert({ tone = 'info', heading = alertLabel[tone], className = '', children, ...props }: AlertProps) {
  return (
    <div {...props} className={`notice notice-${tone} alert ${className}`}>
      <Icon name={tone} />
      <div className="alert-content"><strong>{heading}</strong><div>{children}</div></div>
    </div>
  );
}

interface FormFieldProps extends ComponentPropsWithoutRef<'label'> {
  label: ReactNode;
  helper?: ReactNode;
  feedback?: ReactNode;
  suffix?: string;
}

export function FormField({ label, children, helper, feedback, suffix, className = '', ...props }: FormFieldProps) {
  return (
    <label {...props} className={`field ${className}`}>
      <span>{label}</span>
      {helper !== undefined && <span className="field-helper">{helper}</span>}
      {suffix === undefined ? children : (
        <span className="field-affix">{children}<span className="field-suffix" aria-hidden="true">{suffix}</span></span>
      )}
      {feedback}
    </label>
  );
}

export function Select(props: ComponentPropsWithoutRef<'select'>) {
  return <select {...props} />;
}

export function SearchInput({ label, ...props }: Omit<ComponentPropsWithoutRef<'input'>, 'type'> & { label: string }) {
  return (
    <FormField label={label}>
      <span className="search-input"><Icon name="search" /><input {...props} type="search" /></span>
    </FormField>
  );
}

export function Skeleton({ label }: { label: string }) {
  return (
    <Card aria-busy="true">
      <p role="status">{label}</p>
      <div className="skeleton-lines" aria-hidden="true"><span /><span /><span /></div>
    </Card>
  );
}

interface StateProps { heading: string; children: ReactNode; action?: ReactNode }

export function EmptyState({ heading, children, action }: StateProps) {
  return (
    <div className="empty-state">
      <strong>{heading}</strong>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({ heading, children, action }: StateProps) {
  return <Alert tone="error" heading={heading}>{children}{action}</Alert>;
}
