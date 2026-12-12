import { describe, expect, it } from 'vitest';
import { TRACKS } from '../content';
import { earnedBadges, lessonKey, orderTracks, parseProfile, recommend, ROLES, TIME_DRAINS, trackProgress, type LearningProfile } from '../path';

const allOf = (trackId: string) => {
  const track = TRACKS.find((t) => t.id === trackId)!;
  return track.lessons.map((l) => lessonKey(track.id, l.id));
};

describe('learning path (#82)', () => {
  it('starts everyone with AI Foundations', () => {
    expect(recommend(null, new Set())?.trackId).toBe('ai-foundations');
    const p: LearningProfile = { role: 'development', tools: ['crm'], timeDrain: 'volunteers' };
    expect(recommend(p, new Set())).toMatchObject({ trackId: 'ai-foundations', lessonId: 'what-ai-is-good-at' });
  });

  it('orders by time drain, then role, then tools, then the rest, without repeats', () => {
    const p: LearningProfile = { role: 'development', tools: ['sheets', 'gmail'], timeDrain: 'volunteers' };
    const ids = orderTracks(p).map((t) => t.id);
    expect(ids.slice(0, 5)).toEqual([
      'ai-foundations',
      'volunteer-engagement',
      'crm-donor-data',
      'google-sheets',
      'google-workspace',
    ]);
    expect(new Set(ids).size).toBe(TRACKS.length);
  });

  it('suggests the first unfinished lesson of the time-drain track once Foundations is done', () => {
    const done = new Set(allOf('ai-foundations'));
    const p: LearningProfile = { role: 'other', tools: [], timeDrain: 'grant-writing' };
    expect(recommend(p, done)).toMatchObject({ trackId: 'grant-writing', lessonId: 'need-statement' });
    done.add(lessonKey('grant-writing', 'need-statement'));
    expect(recommend(p, done)?.lessonId).toBe('outcomes-and-logic-model');
  });

  it('returns null when every lesson is done, and awards every badge', () => {
    const done = new Set(TRACKS.flatMap((t) => allOf(t.id)));
    expect(recommend(null, done)).toBeNull();
    expect(earnedBadges(done)).toHaveLength(TRACKS.length);
  });

  it('awards a badge only for a complete track', () => {
    const done = new Set(allOf('ai-foundations').slice(1));
    expect(earnedBadges(done)).toHaveLength(0);
    expect(trackProgress(TRACKS[0], done)).toBe(TRACKS[0].lessons.length - 1);
  });

  it('parses profile rows defensively', () => {
    expect(parseProfile(null)).toBeNull();
    expect(parseProfile({ role: 'ceo', tools: [], time_drain: 'other' })).toBeNull();
    expect(parseProfile({ role: 'programs', tools: ['sheets', 'fax'], time_drain: null })).toEqual({
      role: 'programs',
      tools: ['sheets'],
      timeDrain: 'other',
    });
  });

  it('sends every role and time drain (but "other") to a real, non-required track second', () => {
    for (const { id: role } of ROLES.filter((r) => r.id !== 'other')) {
      const second = orderTracks({ role, tools: [], timeDrain: 'other' })[1];
      expect(second.required, role).toBe(false);
    }
    for (const { id: timeDrain } of TIME_DRAINS.filter((d) => d.id !== 'other')) {
      const order = orderTracks({ role: 'other', tools: [], timeDrain });
      expect(order[1].required, timeDrain).toBe(false);
      expect(order, timeDrain).toHaveLength(TRACKS.length);
    }
    // Each drain picks a different track, so the answer actually changes the path.
    const seconds = TIME_DRAINS.filter((d) => d.id !== 'other').map((d) => orderTracks({ role: 'other', tools: [], timeDrain: d.id })[1].id);
    expect(new Set(seconds).size).toBe(seconds.length);
  });
});
