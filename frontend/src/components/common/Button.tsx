import React from 'react';
import { cn } from '../../utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'neon';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 text-white border border-blue-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_18px_-4px_rgba(59,130,246,0.5)] hover:brightness-110 hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0',
  neon:
    'bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 text-white border border-indigo-300/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_0_26px_-6px_rgba(99,102,241,0.65)] hover:brightness-110 hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50',
  secondary:
    'bg-surface-elevated text-ink border border-border-strong shadow-xs hover:border-accent-border hover:bg-surface-subtle hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-surface-subtle hover:text-ink disabled:opacity-50',
  danger:
    'bg-red-600 text-white border border-red-400/40 shadow-xs hover:bg-red-700 hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13.5px] font-medium rounded-lg gap-1.5',
  md: 'h-10 px-4.5 text-[14.5px] font-medium rounded-xl gap-2',
  lg: 'h-11 px-6 text-[15px] font-semibold rounded-xl gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className,
  disabled,
  children,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright focus-visible:ring-offset-2 focus-visible:ring-offset-canvas cursor-pointer disabled:cursor-not-allowed whitespace-nowrap',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
};
