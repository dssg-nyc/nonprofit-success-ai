import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../lib/api';
import { transitionErrorMessage, transitionTargets } from '../transition';

describe('transitionTargets', () => {
  it('offers only the first stage to a business with none', () => {
    expect(transitionTargets(null)).toEqual([
      { stage: 'initial_meeting', kind: 'first', reasonRequired: false },
    ]);
  });

  it('offers the next stage first, then each earlier stage as a reversal', () => {
    expect(transitionTargets('scoping')).toEqual([
      { stage: 'hackathon_ready', kind: 'advance', reasonRequired: false },
      { stage: 'initial_meeting', kind: 'reversal', reasonRequired: true },
      { stage: 'budget_check', kind: 'reversal', reasonRequired: true },
      { stage: 'data_ethics_committee', kind: 'reversal', reasonRequired: true },
    ]);
  });

  it('marks the attested budget_check advance as needing a reason', () => {
    expect(transitionTargets('initial_meeting')).toEqual([
      { stage: 'budget_check', kind: 'advance', reasonRequired: true },
    ]);
  });

  it('never offers a skip, and nothing from the terminal stage', () => {
    expect(transitionTargets('budget_check').map((t) => t.stage)).not.toContain('scoping');
    expect(transitionTargets('membership')).toEqual([]);
  });
});

describe('transitionErrorMessage', () => {
  it("quotes the guard's name exactly as the server sent it", () => {
    const message = transitionErrorMessage(new ApiError('guard_unmet', 422, 'req-1', 'milestones_complete'));
    expect(message).toContain('Guard not met: milestones_complete');
    expect(message).toContain('every milestone of this business must be completed');
  });

  it('still quotes a guard this build does not know', () => {
    expect(transitionErrorMessage(new ApiError('guard_unmet', 422, null, 'board_signed_off'))).toBe(
      'Stage not changed. Guard not met: board_signed_off.',
    );
  });

  it('names the code and request id of an unexpected refusal', () => {
    expect(transitionErrorMessage(new ApiError('transition_failed', 502, 'req-9'))).toBe(
      'Stage not changed. The server refused the request: transition_failed (request req-9).',
    );
  });

  it('does not claim the stage is unchanged when no response arrived', () => {
    expect(transitionErrorMessage(new ApiError('network_error', null))).toContain('may not have changed');
  });
});
