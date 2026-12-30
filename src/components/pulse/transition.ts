import type { ApiError } from '../../lib/api';
import { STAGE_ORDER, classifyTransition, nextStage } from '../../lib/lifecycle';
import type { EngagementStage } from '../../types';

/**
 * The pure half of the stage-transition control: which moves to offer, and how a refusal
 * from `POST /api/engagement-transition` reads. The rules themselves live in
 * `transition_engagement()` (0005_lifecycle); this only avoids offering a move the
 * function always refuses, and never decides that one is allowed.
 */

export const STAGE_LABEL: Record<EngagementStage, string> = {
  initial_meeting: 'Initial Meeting',
  budget_check: 'Budget Check',
  data_ethics_committee: 'Data Ethics Committee',
  scoping: 'Scoping',
  hackathon_ready: 'Hackathon Ready',
  membership: 'Membership',
};

export interface TransitionTarget {
  stage: EngagementStage;
  kind: 'first' | 'advance' | 'reversal';
  /** A reversal is refused without a reason; `budget_check` is attested by one. */
  reasonRequired: boolean;
}

/** The moves worth offering from `current`: the next stage first, then each earlier one. */
export function transitionTargets(current: EngagementStage | null): TransitionTarget[] {
  if (current === null) {
    return [{ stage: 'initial_meeting', kind: 'first', reasonRequired: false }];
  }
  const targets: TransitionTarget[] = [];
  const next = nextStage(current);
  if (next && classifyTransition(current, next) === 'advance') {
    targets.push({ stage: next, kind: 'advance', reasonRequired: next === 'budget_check' });
  }
  for (const stage of STAGE_ORDER) {
    if (classifyTransition(current, stage) === 'reversal') {
      targets.push({ stage, kind: 'reversal', reasonRequired: true });
    }
  }
  return targets;
}

/** What each guard checks, in plain words. Shown beside the guard's own name, never instead of it. */
const GUARD_MEANING: Record<string, string> = {
  intake_approved: 'the business needs a reviewed and approved intake',
  contract_signed: 'enter a reason attesting that the contract is signed',
  budget_confirmed: 'the Budget Check stage needs a confirmed budget amount',
  ethics_approved: 'an assessment of this business needs an approved ethics review',
  plan_accepted: 'the Scoping stage needs a linked assessment and at least one milestone',
  milestones_complete: 'every milestone of this business must be completed',
};

/**
 * The message staff see when a transition is refused. A guard refusal quotes the guard's
 * name exactly as the server sent it (`condition`), so a report can be matched to
 * lifecycle.md; the plain-words meaning follows when the guard is a known one.
 */
export function transitionErrorMessage(error: ApiError): string {
  const ref = error.requestId ? ` (request ${error.requestId})` : '';
  switch (error.code) {
    case 'guard_unmet': {
      const condition = error.condition ?? 'unknown';
      const meaning = GUARD_MEANING[condition];
      return `Stage not changed. Guard not met: ${condition}${meaning ? ` (${meaning})` : ''}.`;
    }
    case 'reason_required':
      return 'Stage not changed. Moving back to an earlier stage needs a reason.';
    case 'stage_skipped':
      return 'Stage not changed. Stages cannot be skipped.';
    case 'invalid_transition':
      return 'Stage not changed. The business is already at that stage.';
    case 'terminal_stage':
      return 'Stage not changed. Membership is the final stage.';
    case 'conflict':
      return 'Stage not changed. Someone else changed this business at the same time. Reload and try again.';
    case 'forbidden':
      return 'Stage not changed. Only DSSG staff of this organization can change a stage.';
    case 'business_not_found':
      return 'Stage not changed. This business was not found.';
    case 'unauthorized':
      return 'Stage not changed. Your session has ended. Sign in again.';
    case 'network_error':
      return 'Could not reach the server, so the stage may not have changed. Try again; a retry will not move it twice.';
    default:
      return `Stage not changed. The server refused the request: ${error.code}${ref}.`;
  }
}
