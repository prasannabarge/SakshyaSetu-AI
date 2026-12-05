import React from 'react';
import { cn } from '../../utils/cn';

interface FieldWrapperProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  id,
  label,
  error,
  hint,
  required,
  children,
}) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="block text-label font-medium text-ink-secondary">
      {label}
      {required && <span className="ml-0.5 text-status-danger">*</span>}
    </label>
    {children}
    {error ? (
      <p id={`${id}-error`} className="text-[13.5px] font-medium text-status-danger" role="alert">
        {error}
      </p>
    ) : hint ? (
      <p className="text-[13px] text-ink-muted">{hint}</p>
    ) : null}
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, error, hint, required, className, ...rest }, ref) => {
    const fieldId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    return (
      <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
        <input
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={cn(
            'block w-full rounded-xl border bg-surface-elevated px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-subtle shadow-xs transition-colors',
            error
              ? 'border-status-danger focus:border-status-danger focus:ring-2 focus:ring-status-danger/25'
              : 'border-border-strong hover:border-accent-border focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
            className
          )}
          {...rest}
        />
      </FieldWrapper>
    );
  }
);
Input.displayName = 'Input';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export const Select: React.FC<SelectProps> = ({
  id,
  label,
  error,
  hint,
  required,
  options,
  className,
  ...rest
}) => {
  const fieldId = id || `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
      <select
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn(
          'block w-full rounded-xl border border-border-strong bg-surface-elevated px-3.5 py-2.5 text-[15px] text-ink shadow-xs transition-colors hover:border-accent-border focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
          className
        )}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-surface text-ink">
            {opt.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
};

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Textarea: React.FC<TextareaProps> = ({
  id,
  label,
  error,
  hint,
  required,
  className,
  ...rest
}) => {
  const fieldId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
      <textarea
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn(
          'block w-full rounded-xl border border-border-strong bg-surface-elevated px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-subtle shadow-xs transition-colors hover:border-accent-border focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
          className
        )}
        {...rest}
      />
    </FieldWrapper>
  );
};
