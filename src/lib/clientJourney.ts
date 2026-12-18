import type { EngagementStage, EngagementStatus } from '../types/index.js';
import { deriveCurrentStage } from './lifecycle.js';

/**
 * The nonprofit CLIENT journey — the map a pro bono client sees after signing in
 * through the "For Nonprofits" door (docs/client-success-journey.md).
 *
 * This is deliberately NOT the volunteer journey. Data Diplomats (volunteers /
 * team) sign in through the separate "For Data Diplomats" door in
 * `loginIntent.ts` — a @datadiplomats.org Google account with an `admin`
 * profile — and their project-management tools are a separate product surface
 * that is out of scope here. A client must never land in the volunteer tools,
 * and a volunteer never advances a client's steps.
 *
 * The journey starts at Application & review (#88): the intake lives on the
 * DSSG website and the applicant is invited by email to make an account, so
 * account creation and nonprofit validation are not client steps.
 *
 * Shape: one onboarding step (Application & review) before an Engagement exists, then the
 * five Engagement stages from `lifecycle.ts` that make up the pro bono
 * journey proper. The journey ENDS at hackathon_ready: the lifecycle's
 * `membership` stage is staff-side bookkeeping after the journey and is
 * deliberately not a client step (removed 2026-11-24 at the client's
 * direction — there is no membership-offer step in this portal).
 *
 * Pure: types-only imports plus the pure lifecycle derivation. No React,
 * no Supabase, no agent code, matching the `lib/` convention in lifecycle.ts.
 */

export type ClientJourneyStepId =
  | 'application_approved'
  | EngagementStage;

export type ClientJourneyStepStatus = 'completed' | 'current' | 'upcoming';

export interface ClientJourneyStep {
  id: ClientJourneyStepId;
  /** Short label for the timeline. */
  title: string;
  /** One line: what this step is, in the client's words. */
  summary: string;
  /** What the client has to do at this step. */
  clientAction: string;
  /** What DSSG NYC does at this step. */
  dssgAction: string;
  /** The step is done when this is true. */
  exitCriteria: string;
  /** Where the client acts, when the step has a screen today. */
  href?: string;
  /** The engagement stage this step mirrors, for the six lifecycle steps. */
  engagementStage?: EngagementStage;
  /** While this is the current step: what is going on right now (#87). */
  happeningNow: string;
  /** How long this step usually takes. An estimate until time-in-stage is measured. */
  typicalWait: string;
  /** Who acts next while the client waits. */
  nextHuman: string;
  /** Readiness quests the client's team can do during this step (#87). */
  quests?: readonly JourneyQuest[];
}

/** A small task the client can do while a step waits on DSSG. Never asks for data about people. */
export interface JourneyQuest {
  id: string;
  label: string;
}

export interface ClientJourneyStepState extends ClientJourneyStep {
  status: ClientJourneyStepStatus;
}

/** The facts the journey derivation needs. All are already stored today. */
export interface ClientJourneyContext {
  /**
   * DSSG approved the application and an engagement exists for the client.
   * Until the approved-intake → Business/Engagement conversion lands, staff
   * create the first engagement; this flag is `engagements.length > 0`.
   */
  applicationApproved: boolean;
  /** The client's engagement stage rows, one per stage, as in lifecycle.ts. */
  engagements: readonly { stage: EngagementStage; status: EngagementStatus }[];
  /**
   * Whether the client's record is linked to Salesforce
   * (Business.salesforceAccountId). Display-only: the journey runs on
   * Supabase either way — see docs/client-success-journey.md §4.
   */
  salesforceLinked: boolean;
}

const ONBOARDING_STEPS: readonly ClientJourneyStep[] = [
  {
    id: 'application_approved',
    title: 'Application & review',
    summary: 'Tell us the problem you want help with; DSSG reviews every first-time application by hand.',
    clientAction: 'Complete the first-time applicant survey and answer any follow-up questions.',
    dssgAction: 'Scout triages the application and a DSSG reviewer approves, redirects, or declines it.',
    exitCriteria: 'Your application is approved and your first meeting with DSSG is being scheduled.',
    happeningNow: 'A DSSG reviewer reads every first-time application by hand.',
    typicalWait: 'Usually 1–2 weeks after you apply',
    nextHuman: 'A DSSG reviewer',
    href: '/apply',
  },
];

const ENGAGEMENT_STEP_COPY: Record<EngagementStage, Omit<ClientJourneyStep, 'id' | 'engagementStage'>> = {
  initial_meeting: {
    title: 'Meet your DSSG team',
    summary: 'A first working session with DSSG to understand your mission, your data, and the problem.',
    clientAction: 'Meet with us, share context and any existing data, and name your decision-maker.',
    dssgAction: 'We listen, take structured notes, and record the meeting outcome on your engagement.',
    exitCriteria: 'The meeting has happened and both sides agree the problem is worth scoping.',
    happeningNow: 'We are finding a time for your first meeting.',
    typicalWait: 'Usually 1–2 weeks',
    nextHuman: 'DSSG’s engagement lead',
    quests: [
      { id: 'initial_meeting.decision_maker', label: 'Name the person who can say yes to the project' },
      { id: 'initial_meeting.problem_sentence', label: 'Write the problem in one sentence' },
      { id: 'initial_meeting.data_list', label: 'List where your data lives today (spreadsheets, a CRM, paper)' },
      { id: 'initial_meeting.success_picture', label: 'Describe what success looks like in a year' },
    ],
  },
  budget_check: {
    title: 'Make sure it’s doable',
    summary: 'Pro bono does not mean cost-free to run — we confirm the engagement has what it needs.',
    clientAction: 'Confirm any budget, tools, data access, and staff time your organization can commit.',
    dssgAction: 'We record the budget picture on your engagement and flag gaps before work is promised.',
    exitCriteria: 'Budget and commitments are recorded and accepted by DSSG.',
    happeningNow: 'DSSG is checking that the project has the time and tools it needs.',
    typicalWait: 'Usually 1 week',
    nextHuman: 'DSSG’s engagement lead',
    quests: [
      { id: 'budget_check.staff_time', label: 'Agree how many hours a month your staff can give' },
      { id: 'budget_check.tools_list', label: 'List the software you already pay for' },
      { id: 'budget_check.keep_running', label: 'Name who will keep the finished tool running' },
    ],
  },
  data_ethics_committee: {
    title: 'Protect your community’s data',
    summary: 'Your community’s data deserves care. The committee reviews privacy, consent, and risk.',
    clientAction: 'Describe what data exists, who it is about, and any consent or sensitivity constraints.',
    dssgAction: 'The committee reviews the proposed data use and approves it, with conditions, or stops it.',
    exitCriteria: 'The committee has approved the data use for this engagement.',
    happeningNow: 'The Data Ethics Committee is reviewing how your data will be used.',
    typicalWait: 'Usually 2–3 weeks',
    nextHuman: 'The Data Ethics Committee',
    quests: [
      { id: 'data_ethics_committee.who_is_in_data', label: 'Describe, in general terms, who your data is about' },
      { id: 'data_ethics_committee.consent', label: 'Find out what people agreed to when you collected it' },
      { id: 'data_ethics_committee.sensitive', label: 'Flag anything sensitive (health, immigration status, minors)' },
    ],
  },
  scoping: {
    title: 'Shape your project',
    summary: 'We turn the problem into a concrete, buildable project with a charter and a 90-day plan.',
    clientAction: 'Review the assessment and the draft charter / 90-day plan and confirm priorities.',
    dssgAction: 'Our architects assess your current state and draft the charter and plan for your project.',
    exitCriteria: 'A charter and 90-day plan exist and you have confirmed the scope.',
    happeningNow: 'DSSG is drafting your project charter and 90-day plan.',
    typicalWait: 'Usually 2–4 weeks',
    nextHuman: 'A DSSG architect',
    quests: [
      { id: 'scoping.read_charter', label: 'Read the draft charter when it arrives' },
      { id: 'scoping.top_priority', label: 'Pick the one priority that matters most' },
      { id: 'scoping.sample_data', label: 'Prepare a small, de-identified sample of your data' },
    ],
  },
  hackathon_ready: {
    title: 'Ready to build',
    summary: 'Your project is ready to be built — matched to a Data Diplomats team at a hackathon.',
    clientAction: 'Confirm your project summary and be available to the team during the build.',
    dssgAction: 'We finalize the project brief and match it to a volunteer team. (The team’s own tools are separate from this portal.)',
    exitCriteria: 'Your project is marked hackathon-ready. This completes the pro bono journey.',
    happeningNow: 'We are matching your project with a volunteer team.',
    typicalWait: 'Until the next hackathon',
    nextHuman: 'DSSG’s hackathon team',
    quests: [
      { id: 'hackathon_ready.availability', label: 'Block time to be available to the team during the build' },
      { id: 'hackathon_ready.intro', label: 'Write a short welcome note for your volunteer team' },
      { id: 'hackathon_ready.handoff', label: 'Choose who will receive the finished work' },
    ],
  },
  membership: {
    title: 'Membership',
    summary: 'Staff-side stage after the pro bono journey. Not a client journey step.',
    clientAction: 'No client action — this stage is handled by DSSG staff.',
    dssgAction: 'DSSG staff manage membership after the journey ends at Hackathon Ready.',
    exitCriteria: 'Handled outside the client journey.',
    happeningNow: 'Handled by DSSG staff.',
    typicalWait: 'Not applicable',
    nextHuman: 'DSSG staff',
  },
};

/** The full ordered map, before any client state is applied. */
export const CLIENT_JOURNEY_STEPS: readonly ClientJourneyStep[] = [
  ...ONBOARDING_STEPS,
  ...(['initial_meeting', 'budget_check', 'data_ethics_committee', 'scoping', 'hackathon_ready'] as const).map(
    (stage): ClientJourneyStep => ({ id: stage, engagementStage: stage, ...ENGAGEMENT_STEP_COPY[stage] }),
  ),
];

/**
 * Apply a client's facts to the map. Rules:
 * - Onboarding steps complete in order from the context flags.
 * - Engagement steps mirror their stage rows (completed / in_progress /
 *   pending-or-absent), via the same derivation as lifecycle.ts.
 * - Exactly one step is `current` (the first incomplete one), unless every
 *   step is completed.
 */
export function buildClientJourney(ctx: ClientJourneyContext): ClientJourneyStepState[] {
  const byStage = new Map(ctx.engagements.map((e) => [e.stage, e.status]));
  const currentStage = deriveCurrentStage(ctx.engagements)?.stage ?? null;

  const completed = (step: ClientJourneyStep): boolean => {
    switch (step.id) {
      case 'application_approved':
        return ctx.applicationApproved;
      default:
        return step.engagementStage ? byStage.get(step.engagementStage) === 'completed' : false;
    }
  };

  let currentAssigned = false;
  return CLIENT_JOURNEY_STEPS.map((step) => {
    if (completed(step)) return { ...step, status: 'completed' as const };
    // The engagement stage lifecycle says is in progress is current even if an
    // earlier display step is somehow incomplete — surface it as current too.
    if (step.engagementStage && step.engagementStage === currentStage && byStage.get(step.engagementStage) === 'in_progress') {
      currentAssigned = true;
      return { ...step, status: 'current' as const };
    }
    if (!currentAssigned) {
      currentAssigned = true;
      return { ...step, status: 'current' as const };
    }
    return { ...step, status: 'upcoming' as const };
  });
}

/** The one step the client should act on next, or null when the journey is done. */
export function nextClientStep(steps: readonly ClientJourneyStepState[]): ClientJourneyStepState | null {
  return steps.find((s) => s.status === 'current') ?? null;
}


/**
 * Where a step lives as a page. Steps that already had a page before the
 * journey existed keep it — the journey links there and does not rebuild it:
 * application_approved → /apply (their `href`). The five engagement steps
 * had no page of their own (only in-page panels inside /business/:id), so
 * each gets a dedicated journey page: /journey/<step-slug>.
 */
export function clientStepPagePath(step: Pick<ClientJourneyStep, 'id' | 'href'>): string {
  if (step.href) return step.href;
  return `/journey/${step.id.replaceAll('_', '-')}`;
}

/**
 * Resolve a /journey/:stepSlug back to a step, or null. Only engagement
 * steps have journey step pages; onboarding slugs return null (those steps
 * live on their pre-existing pages).
 */
export function stepIdFromSlug(slug: string): ClientJourneyStepId | null {
  const candidate = slug.replaceAll('-', '_');
  const step = CLIENT_JOURNEY_STEPS.find((s) => s.id === candidate && !s.href);
  return step ? step.id : null;
}
