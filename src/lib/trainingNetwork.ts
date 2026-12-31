import { SAMPLE_REGIONS, type SampleRegion } from './trainingSample';

/** One region as training_network() returns it (migration 0023). */
export interface NetworkRow {
  id: string;
  fellows: number;
  associates: number;
}

/**
 * The map's regions from the cohort's real counts. Only regions with a place on the map are
 * drawn, so a region the map cannot place is left out rather than guessed. Volunteers are not
 * part of training, so they are 0 here and the screen hides them when the counts are live.
 */
export function liveRegions(rows: readonly NetworkRow[]): SampleRegion[] {
  const placed = new Map(SAMPLE_REGIONS.map((r) => [r.id, r]));
  return rows.flatMap((row) => {
    const spot = placed.get(row.id);
    return spot ? [{ ...spot, fellows: row.fellows, associates: row.associates, volunteers: 0 }] : [];
  });
}
