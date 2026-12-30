import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Vitest runs in node with no DOM, so React cannot be made to catch a thrown child here.
// These cover what the boundary decides and what it shows; `chunkReload.test.ts` covers the
// one-reload guard.
type Boundary = typeof import('../RouteErrorBoundary');
type ChunkReload = typeof import('../../lib/chunkReload');

let boundary: Boundary;
let chunkReload: ChunkReload;
beforeEach(async () => {
  vi.resetModules();
  chunkReload = await import('../../lib/chunkReload');
  boundary = await import('../RouteErrorBoundary');
});

const missingFile = () => new TypeError('Failed to fetch dynamically imported module: /assets/LearnHub-abc123.js');

describe('RouteErrorBoundary.getDerivedStateFromError', () => {
  it('files a thrown render error as "render"', () => {
    expect(boundary.RouteErrorBoundary.getDerivedStateFromError(new Error('boom'))).toEqual({
      failure: 'render',
      reloading: false,
    });
  });

  it('files a missing screen file as "chunk"', () => {
    expect(boundary.RouteErrorBoundary.getDerivedStateFromError(missingFile())).toEqual({
      failure: 'chunk',
      reloading: false,
    });
  });

  it('shows the loading placeholder, not a message, while a reload is under way', () => {
    const store = { getItem: () => null, setItem: () => undefined };
    expect(chunkReload.claimReload(() => store, 1_000_000)).toBe(true);
    expect(boundary.RouteErrorBoundary.getDerivedStateFromError(new Error('lazy resolved to nothing')).reloading).toBe(true);
  });
});

describe('RouteErrorBoundary.componentDidCatch', () => {
  const stubWindow = (stamp: string | null) => {
    const reload = vi.fn();
    const setItem = vi.fn();
    vi.stubGlobal('window', { sessionStorage: { getItem: () => stamp, setItem }, location: { reload } });
    return { reload, setItem };
  };
  const caught = (error: unknown) => {
    const instance = new boundary.RouteErrorBoundary({ resetKey: '/learn', children: null });
    instance.setState = vi.fn();
    instance.componentDidCatch(error);
    return instance;
  };

  it('reloads once for a missing file', () => {
    const { reload, setItem } = stubWindow(null);
    const instance = caught(missingFile());
    expect(reload).toHaveBeenCalledTimes(1);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(instance.setState).toHaveBeenCalledWith({ reloading: true });
    vi.unstubAllGlobals();
  });

  it('does not reload a second time: the page that came back shows the message', () => {
    const { reload } = stubWindow(String(Date.now()));
    caught(missingFile());
    expect(reload).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('leaves a reload the preload listener already started alone', () => {
    const { reload, setItem } = stubWindow(null);
    expect(chunkReload.claimReload(() => ({ getItem: () => null, setItem: () => undefined }), 1_000_000)).toBe(true);
    caught(missingFile());
    expect(reload).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('never reloads for a render error', () => {
    const { reload, setItem } = stubWindow(null);
    caught(new Error('boom'));
    expect(reload).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('RouteErrorFallback', () => {
  const render = (failure: 'chunk' | 'render') =>
    renderToStaticMarkup(createElement(boundary.RouteErrorFallback, { failure, onReload: () => undefined }));

  it('announces the failure and offers a reload', () => {
    for (const failure of ['chunk', 'render'] as const) {
      const html = render(failure);
      expect(html).toContain('role="alert"');
      expect(html).toContain('Reload page');
    }
  });

  it('says a missing file apart from a broken screen', () => {
    expect(render('chunk')).toContain('This page could not load');
    expect(render('render')).toContain('Something went wrong on this page');
  });
});
