import type { EngagementStatus } from '../../types';

export interface StageRowRef {
  id: string;
  status: EngagementStatus;
  updated_at: string;
}

/**
 * The stage row a partner's health and message drafts are read for: the one in progress,
 * else the one touched last (a partner between stages, or finished). Null with no rows.
 * Two rows in progress should not happen; the newer one wins so the choice is stable.
 */
export function liveEngagement<T extends StageRowRef>(rows: readonly T[]): T | null {
  const newest = (list: readonly T[]) =>
    list.reduce<T | null>((best, row) => (best === null || row.updated_at > best.updated_at ? row : best), null);
  return newest(rows.filter((row) => row.status === 'in_progress')) ?? newest(rows);
}
