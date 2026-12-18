/** "5 min ago", "3 h ago", "2 days ago" from epoch seconds. */
export function relativeTime(seconds?: number): string {
  if (!seconds) return '';
  const mins = Math.max(0, Math.round((Date.now() / 1000 - seconds) / 60));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}
