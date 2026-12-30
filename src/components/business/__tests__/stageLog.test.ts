import { describe, expect, it } from 'vitest';
import { foldStageLogs, formatLogTime } from '../stageLog';

const row = (engagement_id: string, kind: string, detail: unknown, created_at: string) => ({
  engagement_id, kind, detail, created_at,
});

describe('foldStageLogs', () => {
  it('groups notes and sessions by engagement, oldest first', () => {
    const logs = foldStageLogs([
      row('e1', 'session_held', { text: 'Kickoff call' }, '2026-12-02T10:00:00Z'),
      row('e1', 'note_added', { text: 'Sent agenda' }, '2026-12-01T10:00:00Z'),
      row('e2', 'note_added', { text: 'Other stage' }, '2026-12-03T10:00:00Z'),
    ]);
    expect(logs.get('e1')).toEqual([
      { kind: 'note_added', text: 'Sent agenda', at: '2026-12-01T10:00:00Z' },
      { kind: 'session_held', text: 'Kickoff call', at: '2026-12-02T10:00:00Z' },
    ]);
    expect(logs.get('e2')).toHaveLength(1);
  });

  it('ignores lifecycle and other event kinds', () => {
    const logs = foldStageLogs([
      row('e1', 'stage_advanced', { from: 'scoping', to: 'hackathon_ready' }, '2026-12-01T10:00:00Z'),
      row('e1', 'blocker_raised', { text: 'No data access' }, '2026-12-01T11:00:00Z'),
    ]);
    expect(logs.size).toBe(0);
  });

  it('drops an empty note and keeps a session with no text', () => {
    const logs = foldStageLogs([
      row('e1', 'note_added', { text: '   ' }, '2026-12-01T10:00:00Z'),
      row('e1', 'note_added', null, '2026-12-01T10:30:00Z'),
      row('e1', 'session_held', {}, '2026-12-01T11:00:00Z'),
    ]);
    expect(logs.get('e1')).toEqual([{ kind: 'session_held', text: '', at: '2026-12-01T11:00:00Z' }]);
  });
});

describe('formatLogTime', () => {
  it('does not render an unparseable time as a date', () => {
    expect(formatLogTime('not a date')).toBe('Time unknown');
  });
});
