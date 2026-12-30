import type { ApiError } from '../../lib/api';

/** How a refused Envoy or Chronicle draft request reads. `what` is "message" or "story". */
export function draftErrorMessage(error: ApiError, what: string): string {
  const ref = error.requestId ? ` (request ${error.requestId})` : '';
  switch (error.code) {
    case 'membership_stage_required':
      return `No ${what} drafted. A story can be drafted once the business reaches the Membership stage.`;
    case 'forbidden':
      return `No ${what} drafted. Only DSSG staff of this organization can request one.`;
    case 'engagement_not_found':
      return `No ${what} drafted. This engagement was not found.`;
    case 'draft_superseded':
      return `No ${what} drafted. A newer draft already replaced this request. Reload to see it.`;
    case 'model_budget_exceeded':
      return `No ${what} drafted. You have reached this hour's drafting limit. Try again later.`;
    case 'unauthorized':
      return `No ${what} drafted. Your session has ended. Sign in again.`;
    case 'network_error':
      return `Could not reach the server, so it is not known whether a ${what} was drafted. Try again; a retry will not create a second one.`;
    default:
      return `No ${what} drafted. The server refused the request: ${error.code}${ref}.`;
  }
}
