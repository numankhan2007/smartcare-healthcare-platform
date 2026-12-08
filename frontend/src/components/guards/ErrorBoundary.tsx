import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isChunkError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMsg = error?.message || 'An unexpected rendering issue occurred.';
    const isChunkError =
      /dynamically imported module|loading chunk|failed to fetch|importing a module script failed/i.test(rawMsg);
    return {
      hasError: true,
      errorMessage: isChunkError
        ? 'A required application module could not be loaded. Reloading usually resolves this cleanly.'
        : rawMsg,
      isChunkError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[SmartCare ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && this.props.resetKey && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', isChunkError: false });
    }
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '', isChunkError: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-10">
        <div
          role="alert"
          className="sc-card max-w-lg w-full p-6 sm:p-8 text-center space-y-5 border-[var(--color-danger)]/30"
        >
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--color-navy)] m-0">
              Something went wrong on this view
            </h1>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              {this.state.errorMessage}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {this.state.isChunkError ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="sc-btn-primary inline-flex items-center gap-1.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Reload Application</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={this.handleReset}
                className="sc-btn-primary inline-flex items-center gap-1.5 text-sm"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
            )}

            <Link
              to="/"
              onClick={this.handleReset}
              className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }
}
