import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

import { claimReload, isChunkLoadError, isReloading } from '../lib/chunkReload';

import type { ReactNode } from 'react';

export type RouteFailure = 'chunk' | 'render';

const COPY: Record<RouteFailure, { title: string; body: string }> = {
  chunk: {
    title: 'This page could not load',
    body: 'The site may have been updated while you had it open, or your connection dropped. Reload to get the latest version.',
  },
  render: {
    title: 'Something went wrong on this page',
    body: 'Reloading usually fixes it. The menu above still works if you want to go somewhere else.',
  },
};

/** What the boundary shows in place of a screen that failed. */
export function RouteErrorFallback({ failure, onReload }: { failure: RouteFailure; onReload: () => void }) {
  const { title, body } = COPY[failure];
  return (
    <div role="alert" className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-6 text-center">
      <AlertTriangle size={28} className="text-red-600" aria-hidden="true" />
      <h1 className="text-xl font-display font-bold text-dssg-blue">{title}</h1>
      <p className="max-w-md text-sm text-slate-500">{body}</p>
      <button
        type="button"
        onClick={onReload}
        className="bg-slate-900 text-white font-bold px-6 py-2 rounded-xl hover:bg-slate-800 transition-all"
      >
        Reload page
      </button>
    </div>
  );
}

interface Props {
  /** The current path. A change clears the failure, so the header's links leave the fallback. */
  resetKey: string;
  children: ReactNode;
}

interface State {
  failure: RouteFailure | null;
  /** A reload is under way: show the loading placeholder, not a message about to vanish. */
  reloading: boolean;
}

/**
 * Catches a screen that throws while rendering or whose file cannot be fetched (#145).
 * Without it React unmounts the whole tree and the page goes blank. It sits inside the
 * header and footer, so the rest of the site stays usable.
 *
 * A missing file gets one automatic reload, shared with the `vite:preloadError` listener in
 * `main.tsx` through `claimReload`; a second failure inside the window shows the message.
 * Errors in event handlers and in async code do not reach a boundary; screens surface those
 * themselves (`ErrorBanner`). Nothing is reported anywhere yet: where a caught error is sent
 * is an open decision in #145.
 */
export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failure: null, reloading: false };

  static getDerivedStateFromError(error: unknown): State {
    // `isReloading()` is true when the preload listener has already started a reload and the
    // screen then failed for want of its file.
    return { failure: isChunkLoadError(error) ? 'chunk' : 'render', reloading: isReloading() };
  }

  componentDidCatch(error: unknown) {
    if (!isChunkLoadError(error) || isReloading()) return;
    if (!claimReload(() => window.sessionStorage, Date.now())) return;
    this.setState({ reloading: true });
    window.location.reload();
  }

  componentDidUpdate(previous: Props) {
    if (previous.resetKey !== this.props.resetKey && this.state.failure) {
      this.setState({ failure: null, reloading: false });
    }
  }

  render() {
    const { failure, reloading } = this.state;
    if (!failure) return this.props.children;
    if (reloading) return <div className="min-h-[60vh]" aria-busy="true" />;
    return <RouteErrorFallback failure={failure} onReload={() => window.location.reload()} />;
  }
}
