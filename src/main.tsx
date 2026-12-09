import React, { Component, ReactNode, ErrorInfo } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isAbortError } from './utils/errorHelpers';

// Catch and safely suppress benign AbortErrors (e.g. cancelled requests or aborted transactions)
if (typeof window !== 'undefined') {
  window.addEventListener(
    'unhandledrejection',
    (event) => {
      if (isAbortError(event.reason)) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        console.warn('Safely handled unhandled AbortError:', event.reason);
      }
    },
    true
  );

  window.addEventListener(
    'error',
    (event) => {
      if (isAbortError(event.error) || isAbortError(event.message)) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        console.warn('Safely handled AbortError window event:', event.error || event.message);
      }
    },
    true
  );
}

// Cleanup any stale service workers in development mode to prevent 'Unexpected token <' and stuck caches
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.DEV) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister().catch(() => {
        // ignore unregister errors
      });
    }
  }).catch(() => {
    // ignore
  });
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    if (isAbortError(error)) {
      console.warn('Safely ignored AbortError in ErrorBoundary');
      return { hasError: false, error: null };
    }
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (isAbortError(error)) {
      return;
    }
    console.error('Unhandled runtime error caught by ErrorBoundary:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/20 text-rose-400 flex items-center justify-center mb-4 text-2xl font-black">
            ⚠️
          </div>
          <h1 className="text-xl font-black mb-2">সাময়িক ত্রুটি দেখা দিয়েছে</h1>
          <p className="text-xs text-slate-300 max-w-md mb-6 leading-relaxed">
            অ্যাপ্লিকেশনটিতে একটি সমস্যা হয়েছে। পেজটি পুনরায় লোড করে চেষ্টা করুন।
          </p>
          <div className="flex gap-3">
            <button
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition cursor-pointer"
            >
              পুনরায় লোড করুন
            </button>
            <button
              onClick={this.handleReset}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm border border-slate-700 transition cursor-pointer"
            >
              ক্যাশ রিসেট ও লোড
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
