import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../lib/api';
import { draftErrorMessage } from '../draftErrors';

describe('draftErrorMessage', () => {
  it('explains the membership gate', () => {
    expect(draftErrorMessage(new ApiError('membership_stage_required', 422), 'story')).toContain('Membership stage');
  });

  it('does not claim nothing was drafted when no response arrived', () => {
    expect(draftErrorMessage(new ApiError('network_error', null), 'message')).toContain('not known whether');
  });

  it('names the code and request id of an unexpected refusal', () => {
    expect(draftErrorMessage(new ApiError('draft_save_failed', 502, 'req-3'), 'message')).toBe(
      'No message drafted. The server refused the request: draft_save_failed (request req-3).',
    );
  });
});
