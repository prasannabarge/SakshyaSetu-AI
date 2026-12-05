import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-8 text-center">
          <AlertTriangle className="h-8 w-8 text-status-warning" />
          <h2 className="mt-3 text-base font-semibold text-ink">Workspace View Unavailable</h2>
          <p className="mt-1 max-w-md text-xs text-ink-muted">{this.state.message}</p>
          <div className="mt-4">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Reload View
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
