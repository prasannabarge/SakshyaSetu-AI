import React from 'react';
import { cn } from '../../utils/cn';

type CardVariant = 'default' | 'elevated' | 'subtle' | 'interactive' | 'neon';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  variant?: CardVariant;
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4 sm:p-5',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'border border-border bg-surface shadow-card',
  elevated: 'border border-border-strong bg-surface-elevated shadow-elevated',
  subtle: 'border border-border bg-surface-subtle backdrop-blur-sm shadow-xs',
  interactive:
    'border border-border bg-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-border-glow hover:bg-surface-elevated hover:shadow-card-hover',
  neon:
    'border border-accent-border bg-gradient-to-b from-surface-elevated to-surface shadow-elevated transition-all duration-200 hover:border-border-glow hover:shadow-card-hover',
};

export const Card: React.FC<CardProps> = ({
  children,
  className,
  padding = 'md',
  variant = 'default',
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl',
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        className
      )}
    >
      {children}
    </div>
  );
};

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ title, subtitle, action, className }) => {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="space-y-1">
        <h2 className="font-display text-card-title font-semibold text-ink tracking-tight">
          {title}
        </h2>
        {subtitle && <p className="text-[14.5px] leading-relaxed text-ink-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
