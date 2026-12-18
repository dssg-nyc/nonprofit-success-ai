import { describe, expect, it } from 'vitest';
import { CLIENT_JOURNEY_STEPS, buildClientJourney, clientStepPagePath, nextClientStep, stepIdFromSlug, type ClientJourneyContext } from './clientJourney.js';

const base: ClientJourneyContext = {
  applicationApproved: false,
  engagements: [],
  salesforceLinked: false,
};

const statusOf = (ctx: ClientJourneyContext, id: string) =>
  buildClientJourney(ctx).find((s) => s.id === id)?.status;

describe('buildClientJourney', () => {
  it('starts a new client at Application & review, with hackathon_ready last and upcoming (#88)', () => {
    const steps = buildClientJourney(base);
    expect(steps[0]).toMatchObject({ id: 'application_approved', status: 'current' });
    expect(steps).toHaveLength(6);
    expect(steps[steps.length - 1]).toMatchObject({ id: 'hackathon_ready', status: 'upcoming' });
    expect(nextClientStep(steps)?.id).toBe('application_approved');
  });

  it('has no account or validation steps', () => {
    const ids = buildClientJourney(base).map((s) => s.id as string);
    expect(ids).not.toContain('account_created');
    expect(ids).not.toContain('nonprofit_validated');
  });

  it('mirrors engagement stages and makes the in-progress stage current', () => {
    const ctx: ClientJourneyContext = {
      ...base,
      applicationApproved: true,
      engagements: [
        { stage: 'initial_meeting', status: 'completed' },
        { stage: 'budget_check', status: 'in_progress' },
      ],
    };
    expect(statusOf(ctx, 'initial_meeting')).toBe('completed');
    expect(statusOf(ctx, 'budget_check')).toBe('current');
    expect(statusOf(ctx, 'scoping')).toBe('upcoming');
  });

  it('ends at hackathon_ready: completing it completes the journey', () => {
    const ctx: ClientJourneyContext = {
      ...base,
      applicationApproved: true,
      engagements: [
        { stage: 'initial_meeting', status: 'completed' },
        { stage: 'budget_check', status: 'completed' },
        { stage: 'data_ethics_committee', status: 'completed' },
        { stage: 'scoping', status: 'completed' },
        { stage: 'hackathon_ready', status: 'completed' },
      ],
    };
    const steps = buildClientJourney(ctx);
    expect(steps.every((s) => s.status === 'completed')).toBe(true);
    expect(nextClientStep(steps)).toBeNull();
    expect(steps.some((s) => (s.id as string) === 'membership_offer')).toBe(false);
  });

  it('has no membership step at all, even if a membership stage row exists', () => {
    const ctx: ClientJourneyContext = {
      ...base,
      applicationApproved: true,
      engagements: [{ stage: 'membership', status: 'in_progress' }],
    };
    const steps = buildClientJourney(ctx);
    expect(steps.map((s) => s.id)).not.toContain('membership');
    expect(steps.map((s) => s.id)).not.toContain('membership_offer' as never);
    expect(steps[steps.length - 1].id).toBe('hackathon_ready');
  });
});

describe('step pages', () => {
  it('gives Application & review a /journey page (#89)', () => {
    const steps = buildClientJourney(base);
    expect(clientStepPagePath(steps.find((s) => s.id === 'application_approved')!)).toBe('/journey/application-approved');
  });

  it('gives every engagement step its own /journey page', () => {
    const steps = buildClientJourney(base);
    const pathOf = (id: string) => clientStepPagePath(steps.find((s) => s.id === id)!);
    expect(pathOf('initial_meeting')).toBe('/journey/initial-meeting');
    expect(pathOf('budget_check')).toBe('/journey/budget-check');
    expect(pathOf('data_ethics_committee')).toBe('/journey/data-ethics-committee');
    expect(pathOf('scoping')).toBe('/journey/scoping');
    expect(pathOf('hackathon_ready')).toBe('/journey/hackathon-ready');
  });

  it('resolves step-page slugs back to steps', () => {
    expect(stepIdFromSlug('application-approved')).toBe('application_approved');
    expect(stepIdFromSlug('budget-check')).toBe('budget_check');
    expect(stepIdFromSlug('hackathon-ready')).toBe('hackathon_ready');
    expect(stepIdFromSlug('account-created')).toBeNull();
    expect(stepIdFromSlug('nonprofit-validated')).toBeNull();
    expect(stepIdFromSlug('nope')).toBeNull();
  });
});

describe('waiting copy (#87)', () => {
  it('tells the client what is happening, how long, and who is next at every step', () => {
    for (const step of CLIENT_JOURNEY_STEPS) {
      expect(step.happeningNow.length).toBeGreaterThan(0);
      expect(step.typicalWait.length).toBeGreaterThan(0);
      expect(step.nextHuman.length).toBeGreaterThan(0);
    }
  });

  it('uses outcome-based titles for the engagement steps, not internal stage names', () => {
    const titles = CLIENT_JOURNEY_STEPS.filter((s) => s.engagementStage).map((s) => s.title);
    expect(titles).not.toContain('Budget Check');
    expect(titles).not.toContain('Data Ethics Committee');
    expect(titles.at(-1)).toBe('Ready to build');
  });
});
