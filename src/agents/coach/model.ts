import { deriveHitlTier } from '../../guardrails/hitl.js';
import { GatewayError } from '../../model/errors.js';
import { callModel } from '../../model/gateway.js';
import type { CoachReview, CoachReviewRequest } from '../../types/index.js';
import { detectWarnings } from './review.js';
import { buildCoachPrompt, coachModelSchema } from './schema.js';

export const COACH_REVIEW_PROMPT_VERSION = 'coach-review-0.01';

/**
 * The model-backed coach. `review.ts` `reviewDraft()` is its deterministic counterpart.
 * The caller must not pass text that `containsPersonalData()` flags — the route checks.
 *
 * Check text, warnings and tier come from code. An answer that skips or repeats a check
 * is unusable and throws, so the route serves the fallback (rule 2: never a partial review).
 */
export async function reviewWithModel(
  input: CoachReviewRequest,
): Promise<{ review: CoachReview; runId: string | null; model: string }> {
  const { object, runId, model } = await callModel({
    agent: 'coach',
    schema: coachModelSchema,
    prompt: buildCoachPrompt(input),
    promptVersion: COACH_REVIEW_PROMPT_VERSION,
    maxOutputTokens: 1_200,
    recordTier: () => deriveHitlTier('coach'),
    failureStatus: 'fallback',
  });

  const byIndex = new Map(object.items.map((item) => [item.index, item]));
  const covers =
    object.items.length === input.checklist.length && input.checklist.every((_, i) => byIndex.has(i));
  if (!covers) {
    // The run is already recorded as a success: the call worked, its answer was unusable.
    const err = new GatewayError('model_parse_error', 502, 'coach review does not cover every check exactly once');
    err.runId = runId;
    throw err;
  }
  const items = input.checklist.map((check, i) => {
    const item = byIndex.get(i)!;
    return { check, status: item.status, note: item.note };
  });

  return { review: { items, warnings: detectWarnings(input.text), hitlTier: deriveHitlTier('coach') }, runId, model };
}
