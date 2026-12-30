/**
 * Recovering from a screen whose file is gone (#145). Every screen is loaded on demand, and a
 * deploy replaces those files, so a browser still holding the old page asks for one that no
 * longer exists. One reload picks up the new build. The timestamp stops a loop when the file
 * is missing for another reason: a second failure inside the window is shown, not reloaded.
 *
 * Shared by the `vite:preloadError` listener in `src/app/main.tsx` and by
 * `RouteErrorBoundary`, so the two cannot reload one after the other.
 */

export const RELOAD_KEY = 'dssg_reloaded_at';
export const RELOAD_WINDOW_MS = 60_000;

type ReloadStore = Pick<Storage, 'getItem' | 'setItem'>;

/** What each browser says when a dynamic import or its stylesheet cannot be fetched. */
const CHUNK_LOAD_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
  /not a valid JavaScript MIME type/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === 'ChunkLoadError') return true;
  return CHUNK_LOAD_PATTERNS.some((pattern) => pattern.test(error.message));
}

// In memory on purpose: the reload itself clears it, so it is true only while one is under way.
let reloading = false;

/** True from a claimed reload until the page is replaced. */
export function isReloading(): boolean {
  return reloading;
}

/**
 * Claims the one automatic reload. True means the caller should reload now. False means one
 * was claimed inside the window, or the claim could not be recorded, and reloading without a
 * record could loop.
 *
 * The store is passed as a getter because reading `window.sessionStorage` can itself throw.
 */
export function claimReload(getStore: () => ReloadStore, now: number): boolean {
  try {
    const store = getStore();
    if (now - Number(store.getItem(RELOAD_KEY)) < RELOAD_WINDOW_MS) return false;
    store.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  reloading = true;
  return true;
}
