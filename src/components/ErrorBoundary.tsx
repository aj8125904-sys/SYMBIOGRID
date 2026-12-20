import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SymbioGrid ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#1A104F] text-[#FFF8E7] p-6 mood-mandala-bg">
          <div className="max-w-md w-full rounded-3xl bg-[#120B38] border-4 border-[#F8CA48] p-7 text-center space-y-4 mood-comic-card">
            <h1 className="font-poster text-4xl text-[#F8CA48]">SYSTEM hiccup</h1>
            <p className="text-sm text-[#FDE9B6] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full bg-[#F8CA48] text-[#120B38] font-extrabold text-sm"
            >
              Reload SymbioGrid
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
