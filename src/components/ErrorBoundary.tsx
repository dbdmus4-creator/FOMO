import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(displayMessage);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = parsed.error.includes('Missing or insufficient permissions')
          ? 'You do not have permission to access this financial record. Please sign in with your verified Google account.'
          : parsed.error;
      }
    } catch {
      // Keep original plain message
    }
    return {
      hasError: true,
      errorMessage: displayMessage,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('FOMO Application ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#161513] text-[#DED6CA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#201E1B] rounded-[32px] p-8 border border-[#DED6CA]/15 shadow-xl space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#9E3529]/20 text-[#DF7366] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-display font-extrabold text-[#DED6CA]">
                Something went wrong
              </h1>
              <p className="text-xs text-[#B3AAA0] leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#A35233] hover:bg-[#8C452A] text-[#F0E9DF] font-display font-bold text-xs cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload FOMO</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
