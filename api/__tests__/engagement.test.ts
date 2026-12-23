import { describe, expect, it } from 'vitest';
import {
  EVENT_SUMMARY_MAX_CHARS,
  EVENT_SUMMARY_MAX_LINES,
  achievedOutcomesFromEvents,
  summariseEvents,
} from '../_engagement';

const row = (kind: string, created_at: string, detail: unknown = null) => ({ kind, created_at, detail });

describe('summariseEvents (D48)', () => {
  it('is empty for no rows', () => {
    expect(summariseEvents([])).toEqual([]);
  });

  it('writes one verb phrase per event from kind and day, oldest first', () => {
    expect(
      summariseEvents([
        row('blocker_raised', '2026-03-09T23:59:00Z'),
        row('session_held', '2026-03-02T08:00:00Z'),
      ]),
    ).toEqual(['held a session on 2026-03-02', 'raised a blocker on 2026-03-09']);
  });

  it('names the stages of a lifecycle event, and only known stage names', () => {
    expect(
      summariseEvents([
        row('stage_advanced', '2026-03-02T08:00:00Z', { from: 'scoping', to: 'hackathon_ready', reason: 'Jane asked' }),
        row('stage_reverted', '2026-03-03T08:00:00Z', { from: 'jane@example.org', to: 'scoping' }),
        row('stage_advanced', '2026-03-04T08:00:00Z', null),
      ]),
    ).toEqual([
      'advanced the engagement from scoping to hackathon_ready on 2026-03-02',
      'moved the engagement back on 2026-03-03',
      'advanced the engagement on 2026-03-04',
    ]);
  });

  it('never carries free text: notes, reasons, evidence or any other detail key', () => {
    const lines = summariseEvents([
      row('note_added', '2026-03-02T08:00:00Z', { text: 'Met Jane Doe (555-0100) at 12 Elm St' }),
      row('session_held', '2026-03-03T08:00:00Z', { text: 'jane@example.org', outcome: 'secret', attendees: ['Jane'] }),
      row('stage_advanced', '2026-03-04T08:00:00Z', {
        from: 'scoping',
        to: 'hackathon_ready',
        reason: 'Jane Doe signed off',
        evidence: { who: 'Jane' },
      }),
    ]);
    expect(lines.join(' ')).not.toMatch(/Jane|555|Elm|example|secret/);
    for (const line of lines) expect(line).toMatch(/^[a-z ]+( from \w+ to \w+)? on \d{4}-\d{2}-\d{2}$/);
  });

  it('keeps the latest 10 events when there are more, still oldest first', () => {
    const rows = Array.from({ length: 14 }, (_, i) => row('session_held', `2026-03-${String(i + 1).padStart(2, '0')}T08:00:00Z`));
    const lines = summariseEvents(rows);
    expect(lines).toHaveLength(EVENT_SUMMARY_MAX_LINES);
    expect(lines[0]).toBe('held a session on 2026-03-05');
    expect(lines[9]).toBe('held a session on 2026-03-14');
  });

  // A line is built from closed vocabularies, so the cap cannot be hit by real data; this
  // pins the longest shape (a lifecycle line with both stage names) under the limit.
  it('keeps the longest line shape within 200 characters', () => {
    const lines = summariseEvents([
      row('stage_advanced', '2026-03-02T08:00:00Z', { from: 'scoping', to: 'hackathon_ready' }),
      row('stage_reverted', '2026-03-03T08:00:00Z', { from: 'hackathon_ready', to: 'scoping' }),
    ]);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(EVENT_SUMMARY_MAX_CHARS);
  });

  it('skips an unknown kind or an unparseable date rather than guessing', () => {
    expect(summariseEvents([row('who_knows', '2026-03-02T08:00:00Z'), row('session_held', 'not a date')])).toEqual([]);
  });
});

describe('achievedOutcomesFromEvents (D46)', () => {
  it('is empty for no rows and for events without an outcome', () => {
    expect(achievedOutcomesFromEvents([])).toEqual([]);
    expect(achievedOutcomesFromEvents([row('milestone_completed', '2026-03-02T08:00:00Z', { milestone_id: 'm1' })])).toEqual([]);
  });

  it('reads detail.outcome of milestone_completed events only', () => {
    expect(
      achievedOutcomesFromEvents([
        row('milestone_completed', '2026-03-03T08:00:00Z', { outcome: '  Forecast error fell to 12%  ' }),
        row('note_added', '2026-03-04T08:00:00Z', { outcome: 'not this', text: 'nor this' }),
        row('stage_advanced', '2026-03-05T08:00:00Z', { outcome: 'nor this' }),
        row('milestone_completed', '2026-03-02T08:00:00Z', { outcome: 'Dashboard live' }),
        row('milestone_completed', '2026-03-06T08:00:00Z', { outcome: 42 }),
        row('milestone_completed', '2026-03-07T08:00:00Z', { outcome: '   ' }),
      ]),
    ).toEqual(['Dashboard live', 'Forecast error fell to 12%']);
  });

  it('drops duplicates and over-long text, and caps at 10', () => {
    const rows = [
      row('milestone_completed', '2026-03-01T08:00:00Z', { outcome: 'x'.repeat(301) }),
      row('milestone_completed', '2026-03-02T08:00:00Z', { outcome: 'Same' }),
      row('milestone_completed', '2026-03-03T08:00:00Z', { outcome: 'Same' }),
      ...Array.from({ length: 20 }, (_, i) => row('milestone_completed', `2026-04-${String(i + 1).padStart(2, '0')}T08:00:00Z`, { outcome: `O${i}` })),
    ];
    // 21 distinct outcomes survive the filters ('Same' once, then O0..O19); the cap keeps
    // the latest 10, oldest first, so the most recent results are never the ones dropped.
    expect(achievedOutcomesFromEvents(rows)).toEqual(Array.from({ length: 10 }, (_, i) => `O${i + 10}`));
  });

  it('keeps a duplicate once and drops over-long text when under the cap', () => {
    expect(
      achievedOutcomesFromEvents([
        row('milestone_completed', '2026-03-01T08:00:00Z', { outcome: 'x'.repeat(301) }),
        row('milestone_completed', '2026-03-02T08:00:00Z', { outcome: 'Same' }),
        row('milestone_completed', '2026-03-03T08:00:00Z', { outcome: 'Same' }),
        row('milestone_completed', '2026-03-04T08:00:00Z', { outcome: 'Other' }),
      ]),
    ).toEqual(['Same', 'Other']);
  });
});
