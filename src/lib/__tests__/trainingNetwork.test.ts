import { describe, expect, it } from 'vitest';
import { liveRegions } from '../trainingNetwork';
import { SAMPLE_REGIONS } from '../trainingSample';

describe('liveRegions', () => {
  it('uses the cohort counts for regions the map can place, and keeps their place on the map', () => {
    const regions = liveRegions([{ id: 'northeast', fellows: 2, associates: 9 }, { id: 'south', fellows: 1, associates: 4 }]);
    expect(regions.map((r) => r.id)).toEqual(['northeast', 'south']);
    const northeast = regions.find((r) => r.id === 'northeast')!;
    expect(northeast).toMatchObject({ fellows: 2, associates: 9, volunteers: 0, name: 'Northeast' });
    expect(northeast.lon).toBe(SAMPLE_REGIONS.find((r) => r.id === 'northeast')!.lon);
  });
  it('leaves out a region the map cannot place instead of guessing where it is', () => {
    expect(liveRegions([{ id: 'atlantis', fellows: 1, associates: 1 }])).toEqual([]);
  });
  it('returns nothing for an empty cohort', () => {
    expect(liveRegions([])).toEqual([]);
  });
});
