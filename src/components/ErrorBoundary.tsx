import React from "react";

interface State {
  failed: boolean;
}

/** Last line of defence: a crash in any page shows this instead of a blank screen. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // Kept for the browser console; there's no error-reporting service wired up.
    console.error("Unhandled UI error", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b0b0c] px-6 text-center text-white">
        <p className="font-serif text-3xl">
          Randévu<span className="text-[#E8202A]">.</span>
        </p>
        <h1 className="mt-8 font-serif text-4xl leading-tight">Something went wrong.</h1>
        <p className="mt-3 max-w-sm text-[14px] text-neutral-400">
          This page hit a problem. Reloading usually fixes it. Your tickets and account are safe.
        </p>
        <div className="mt-8 flex gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cursor-pointer bg-[#E8202A] px-6 py-3 text-[13px] font-bold text-white hover:bg-[#ff2f39]"
          >
            Reload
          </button>
          <a href="/" className="border border-white/15 px-6 py-3 text-[13px] font-bold text-white hover:border-white/40">
            Home
          </a>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
