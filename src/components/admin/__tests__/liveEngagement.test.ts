import { describe, expect, it } from 'vitest';
import { liveEngagement, type StageRowRef } from '../liveEngagement';

const row = (id: string, status: StageRowRef['status'], updated_at: string): StageRowRef => ({ id, status, updated_at });

describe('liveEngagement', () => {
  it('is null for a partner with no stage rows', () => {
    expect(liveEngagement([])).toBeNull();
  });

  it('prefers the row in progress over a newer completed one', () => {
    const rows = [row('done', 'completed', '2026-12-20T00:00:00Z'), row('live', 'in_progress', '2026-12-01T00:00:00Z')];
    expect(liveEngagement(rows)?.id).toBe('live');
  });

  it('falls back to the row touched last when none is in progress', () => {
    const rows = [row('old', 'completed', '2026-11-01T00:00:00Z'), row('new', 'completed', '2026-12-01T00:00:00Z'), row('p', 'pending', '2026-10-01T00:00:00Z')];
    expect(liveEngagement(rows)?.id).toBe('new');
  });

  it('picks the newer of two rows in progress', () => {
    const rows = [row('a', 'in_progress', '2026-12-01T00:00:00Z'), row('b', 'in_progress', '2026-12-02T00:00:00Z')];
    expect(liveEngagement(rows)?.id).toBe('b');
  });
});
