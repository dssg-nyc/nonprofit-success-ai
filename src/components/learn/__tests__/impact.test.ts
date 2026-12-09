import { describe, expect, it } from 'vitest';
import { TRACKS } from '../content';
import { impactCsv, summarizeImpact, type ProgressRow } from '../impact';

const row = (user: string, track: string, lesson: string, minutes: number | null = null, at = '2026-11-05T10:00:00Z'): ProgressRow => ({
  user_id: user, track_id: track, lesson_id: lesson, minutes_saved: minutes, completed_at: at,
});
const foundations = TRACKS[0];

describe('learning impact (#82)', () => {
  const progress = [
    ...foundations.lessons.map((l, i) => row('u1', foundations.id, l.id, i === 0 ? 30 : null)),
    row('u2', foundations.id, foundations.lessons[0].id, 90, '2026-12-01T00:00:00Z'),
    row('u2', 'grant-writing', 'need-statement', null, '2026-12-02T00:00:00Z'),
    row('u3', 'retired-track', 'gone', 600),
  ];
  const impact = summarizeImpact(progress, [{ user_id: 'u1', role: 'programs' }, { user_id: 'u2', role: 'programs' }]);

  it('counts members, lessons and minutes, ignoring unknown lessons', () => {
    expect(impact.members).toBe(2);
    expect(impact.lessonsCompleted).toBe(foundations.lessons.length + 2);
    expect(impact.minutesSaved).toBe(120);
    expect(impact.membersReportingTime).toBe(2);
  });

  it('counts starts and completions per track', () => {
    const f = impact.tracks.find((t) => t.trackId === foundations.id)!;
    expect(f).toMatchObject({ started: 2, completed: 1, lessonsCompleted: foundations.lessons.length + 1 });
    expect(impact.tracks.find((t) => t.trackId === 'grant-writing')).toMatchObject({ started: 1, completed: 0 });
  });

  it('hides role groups smaller than five', () => {
    expect(impact.roles.find((r) => r.role === 'programs')?.members).toBeNull();
    expect(impact.roles.find((r) => r.role === 'executive')?.members).toBe(0);
    const many = Array.from({ length: 5 }, (_, i) => ({ user_id: `p${i}`, role: 'executive' }));
    expect(summarizeImpact([], many).roles.find((r) => r.role === 'executive')?.members).toBe(5);
  });

  it('groups lessons by month, oldest first', () => {
    expect(impact.byMonth).toEqual([
      { month: '2026-11', lessons: foundations.lessons.length },
      { month: '2026-12', lessons: 2 },
    ]);
  });

  it('exports a CSV with no user ids', () => {
    const csv = impactCsv(impact);
    expect(csv).toContain('hours saved (self-reported),2.0');
    expect(csv).not.toMatch(/\bu[123]\b/);
    expect(csv.split('\n').filter((l) => l.includes('"')).length).toBe(TRACKS.length);
  });
});
