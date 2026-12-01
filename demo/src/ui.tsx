import type { ComponentPropsWithoutRef, ReactNode } from 'react';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'primary' | 'secondary' | 'quiet';
}

export function Button({ variant = 'primary', type = 'button', className = '', ...props }: ButtonProps) {
  return <button {...props} type={type} className={`button button-${variant} ${className}`} />;
}

export function Card({ className = '', ...props }: ComponentPropsWithoutRef<'section'>) {
  return <section {...props} className={`panel ${className}`} />;
}

interface StatProps {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  tone?: 'neutral' | 'favorable' | 'unfavorable';
  className?: string;
}

export function Stat({ label, value, detail, tone = 'neutral', className = '' }: StatProps) {
  return (
    <div className={`metric metric-${tone} ${className}`}>
      <dt>{label}</dt>
      <dd>
        <bdi className="metric-value">{value}</bdi>
        {detail !== undefined && <span className="metric-detail">{detail}</span>}
      </dd>
    </div>
  );
}

interface TableProps extends ComponentPropsWithoutRef<'table'> {
  label: string;
  scrollClassName?: string;
}

export function DataTable({ label, scrollClassName = '', ...props }: TableProps) {
  return (
    <div className={`table-scroll ${scrollClassName}`} tabIndex={0} role="region" aria-label={label}>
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

interface AlertProps extends ComponentPropsWithoutRef<'div'> {
  tone?: 'info' | 'error' | 'warning' | 'success';
}

export function Alert({ tone = 'info', className = '', ...props }: AlertProps) {
  return <div {...props} className={`notice notice-${tone} ${className}`} />;
}

interface FieldProps extends ComponentPropsWithoutRef<'label'> {
  label: ReactNode;
}

export function Field({ label, children, className = '', ...props }: FieldProps) {
  return (
    <label {...props} className={`field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}
