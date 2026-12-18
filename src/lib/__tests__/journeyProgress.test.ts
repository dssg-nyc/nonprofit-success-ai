import { describe, expect, it } from 'vitest';
import { buildClientJourney, type ClientJourneyContext } from '../clientJourney';
import {
  completedStepIds,
  isClosedDecision,
  isJourneyComplete,
  isJourneyDecision,
  newlyCompletedSteps,
  parseSeenSteps,
  stageMetrics,
} from '../journeyProgress';

const ctx = (engagements: ClientJourneyContext['engagements']): ClientJourneyContext => ({
  applicationApproved: engagements.length > 0,
  engagements,
  salesforceLinked: false,
});

describe('milestones', () => {
  it('celebrates nothing on a first visit, then only what changed', () => {
    const steps = buildClientJourney(ctx([{ stage: 'initial_meeting', status: 'completed' }, { stage: 'budget_check', status: 'in_progress' }]));
    expect(newlyCompletedSteps(steps, null)).toEqual([]);
    const seen = new Set(['application_approved']);
    expect(newlyCompletedSteps(steps, seen).map((s) => s.id)).toEqual(['initial_meeting']);
    expect(newlyCompletedSteps(steps, new Set(completedStepIds(steps)))).toEqual([]);
  });

  it('parses the seen list defensively', () => {
    expect(parseSeenSteps(null)).toBeNull();
    expect(parseSeenSteps('junk')).toBeNull();
    expect([...parseSeenSteps('["scoping", 3]')!]).toEqual(['scoping']);
  });

  it('knows when the journey is complete', () => {
    const all = (['initial_meeting', 'budget_check', 'data_ethics_committee', 'scoping', 'hackathon_ready'] as const).map((stage) => ({ stage, status: 'completed' as const }));
    expect(isJourneyComplete(buildClientJourney(ctx(all)))).toBe(true);
    expect(isJourneyComplete(buildClientJourney(ctx([])))).toBe(false);
  });
});

describe('decisions', () => {
  it('validates and classifies decisions', () => {
    expect(isJourneyDecision('declined')).toBe(true);
    expect(isJourneyDecision('maybe')).toBe(false);
    expect(isClosedDecision('redirected')).toBe(true);
    expect(isClosedDecision('approved')).toBe(false);
    expect(isClosedDecision(null)).toBe(false);
  });
});

describe('stageMetrics', () => {
  it('reports counts and median days per stage', () => {
    const d = (day: number) => new Date(Date.UTC(2026, 0, day));
    const rows = [
      { stage: 'scoping' as const, status: 'completed' as const, createdAt: d(1), updatedAt: d(11) },
      { stage: 'scoping' as const, status: 'completed' as const, createdAt: d(1), updatedAt: d(21) },
      { stage: 'scoping' as const, status: 'in_progress' as const, createdAt: d(1), updatedAt: d(1) },
    ];
    const [m] = stageMetrics(rows, ['scoping'], d(6));
    expect(m).toEqual({ stage: 'scoping', inProgress: 1, completed: 2, medianDaysToComplete: 15, medianDaysOpen: 5 });
    expect(stageMetrics([], ['budget_check'])[0].medianDaysToComplete).toBeNull();
  });
});
