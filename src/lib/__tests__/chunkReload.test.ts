import { beforeEach, describe, expect, it, vi } from 'vitest';

type ChunkReload = typeof import('../chunkReload');

// `isReloading` is module state that only a real page reload clears, so each test gets a
// fresh copy of the module.
let mod: ChunkReload;
beforeEach(async () => {
  vi.resetModules();
  mod = await import('../chunkReload');
});

const memoryStore = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

describe('isChunkLoadError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://example.org/assets/LessonPage-abc123.js',
    'error loading dynamically imported module: https://example.org/assets/LessonPage-abc123.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/LessonPage-abc123.css',
    "'text/html' is not a valid JavaScript MIME type.",
  ])('recognises %s', (message) => {
    expect(mod.isChunkLoadError(new TypeError(message))).toBe(true);
  });

  it('recognises an error named ChunkLoadError', () => {
    const error = new Error('Loading chunk 7 failed.');
    error.name = 'ChunkLoadError';
    expect(mod.isChunkLoadError(error)).toBe(true);
  });

  it('does not take a render error, a network error or a non-error for a missing file', () => {
    expect(mod.isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(mod.isChunkLoadError(new TypeError('Failed to fetch'))).toBe(false);
    expect(mod.isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
    expect(mod.isChunkLoadError(null)).toBe(false);
  });
});

describe('claimReload', () => {
  it('grants the first claim, records when, and marks a reload as under way', () => {
    const store = memoryStore();
    expect(mod.isReloading()).toBe(false);
    expect(mod.claimReload(() => store, 1_000_000)).toBe(true);
    expect(store.getItem(mod.RELOAD_KEY)).toBe('1000000');
    expect(mod.isReloading()).toBe(true);
  });

  it('refuses a second claim inside the window, so a missing file cannot loop', () => {
    const store = memoryStore();
    expect(mod.claimReload(() => store, 1_000_000)).toBe(true);
    expect(mod.claimReload(() => store, 1_000_000 + mod.RELOAD_WINDOW_MS - 1)).toBe(false);
    expect(store.getItem(mod.RELOAD_KEY)).toBe('1000000');
  });

  it('refuses a claim recorded by an earlier page load and leaves no reload under way', () => {
    // The page that reloaded wrote the stamp; this is the page that came back, still failing.
    const store = memoryStore({ [mod.RELOAD_KEY]: '1000000' });
    expect(mod.claimReload(() => store, 1_005_000)).toBe(false);
    expect(mod.isReloading()).toBe(false);
  });

  it('grants a claim again once the window has passed', () => {
    const store = memoryStore({ [mod.RELOAD_KEY]: '1000000' });
    expect(mod.claimReload(() => store, 1_000_000 + mod.RELOAD_WINDOW_MS)).toBe(true);
  });

  it('refuses when the store cannot be reached, read or written', () => {
    const blocked = () => {
      throw new Error('SecurityError');
    };
    expect(mod.claimReload(blocked, 1_000_000)).toBe(false);
    expect(mod.claimReload(() => ({ getItem: blocked, setItem: blocked }), 1_000_000)).toBe(false);
    expect(mod.claimReload(() => ({ getItem: () => null, setItem: blocked }), 1_000_000)).toBe(false);
    expect(mod.isReloading()).toBe(false);
  });
});
