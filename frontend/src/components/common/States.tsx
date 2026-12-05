import React from 'react';
import { AlertCircle, Inbox } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-14 text-center shadow-card">
    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-accent-border bg-accent-subtle text-accent-bright">
      {icon || <Inbox className="h-6 w-6" />}
    </div>
    <h3 className="mt-4 font-display text-lg font-semibold text-ink">{title}</h3>
    <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-muted">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-6">
        <Button size="md" variant="neon" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-status-danger-border bg-status-danger-bg px-4 py-3.5 text-[14.5px] text-status-danger shadow-xs"
  >
    <div className="flex items-center gap-3">
      <AlertCircle className="h-5 w-5 shrink-0" />
      <span className="font-medium">{message}</span>
    </div>
    {onRetry && (
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    )}
  </div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-lg bg-surface-muted', className)}
  />
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading workspace...' }) => (
  <div className="space-y-5 py-4" aria-busy="true" aria-label={label}>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3">
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="h-8 w-16" />
          <SkeletonBlock className="h-3.5 w-32" />
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-border bg-surface p-6 shadow-card space-y-4">
      <div className="flex items-center gap-3">
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent"
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-ink-muted">{label}</span>
      </div>
      <SkeletonBlock className="h-12 w-full" />
      <SkeletonBlock className="h-12 w-full" />
      <SkeletonBlock className="h-12 w-3/4" />
    </div>
  </div>
);
