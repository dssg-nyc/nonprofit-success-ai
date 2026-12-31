/**
 * Calls `refresh` each time the page comes back into view, so a teammate's Accept or a new
 * staff assignment shows without a reload. No polling. Returns the cleanup.
 */
export function refreshOnReturn(
  refresh: () => void,
  page: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> = document,
): () => void {
  const onChange = () => {
    if (page.visibilityState === 'visible') refresh();
  };
  page.addEventListener('visibilitychange', onChange);
  return () => page.removeEventListener('visibilitychange', onChange);
}
