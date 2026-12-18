import { describe, expect, it } from 'vitest';
import { CLIENT_JOURNEY_STEPS } from '../clientJourney';
import { allQuestIds, parseCheckedQuests, questProgress, questStorageKey, toggleQuest } from '../journeyQuests';

const known = allQuestIds(CLIENT_JOURNEY_STEPS);

describe('readiness quests', () => {
  it('gives every engagement step 3–4 quests with unique ids, and onboarding steps none', () => {
    for (const step of CLIENT_JOURNEY_STEPS) {
      const n = step.quests?.length ?? 0;
      if (step.engagementStage) expect(n).toBeGreaterThanOrEqual(3);
      else expect(n).toBe(0);
      expect(n).toBeLessThanOrEqual(4);
    }
    const ids = CLIENT_JOURNEY_STEPS.flatMap((s) => (s.quests ?? []).map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keys storage per user', () => {
    expect(questStorageKey('u1')).not.toBe(questStorageKey('u2'));
  });

  it('parses only known string ids and survives junk', () => {
    expect(parseCheckedQuests(null, known).size).toBe(0);
    expect(parseCheckedQuests('not json', known).size).toBe(0);
    expect(parseCheckedQuests('{"a":1}', known).size).toBe(0);
    const parsed = parseCheckedQuests(JSON.stringify(['scoping.top_priority', 'nope', 7]), known);
    expect([...parsed]).toEqual(['scoping.top_priority']);
  });

  it('toggles without mutating and counts progress per step', () => {
    const scoping = CLIENT_JOURNEY_STEPS.find((s) => s.id === 'scoping')!;
    const empty = new Set<string>();
    const one = toggleQuest(empty, 'scoping.top_priority');
    expect(empty.size).toBe(0);
    expect(questProgress(scoping, one)).toEqual({ done: 1, total: 3 });
    expect(questProgress(scoping, toggleQuest(one, 'scoping.top_priority')).done).toBe(0);
  });
});
