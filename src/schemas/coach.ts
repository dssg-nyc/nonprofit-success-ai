import { z } from 'zod';

/**
 * Wire shape of `POST /api/coach-review` (#82, phase 3): the Learning Hub's "Try it here"
 * coach. A member pastes an AI tool's answer; the coach reviews it against that lesson's
 * "Check it before it goes out" list. Feedback only — nothing is saved or sent.
 */

export const COACH_TEXT_MAX = 6_000;
export const COACH_CHECKLIST_MAX = 8;

export const coachReviewRequestSchema = z.object({
  lessonTitle: z.string().trim().min(1).max(160),
  checklist: z.array(z.string().trim().min(1).max(300)).min(1).max(COACH_CHECKLIST_MAX),
  text: z.string().trim().min(1).max(COACH_TEXT_MAX),
});

export const COACH_ITEM_STATUSES = ['looks_ok', 'needs_attention', 'check_yourself'] as const;

export const coachItemSchema = z.object({
  check: z.string(),
  status: z.enum(COACH_ITEM_STATUSES),
  note: z.string(),
});

export const COACH_WARNINGS = ['personal_data', 'unfilled_placeholders', 'too_short'] as const;

export const coachReviewSchema = z.object({
  /** One per checklist item, same order. */
  items: z.array(coachItemSchema),
  /** Raised by code, never by the model. */
  warnings: z.array(z.enum(COACH_WARNINGS)),
  /** The member reads and decides: always L3. */
  hitlTier: z.literal('L3'),
});

export const coachReviewResponseSchema = coachReviewSchema.extend({
  source: z.enum(['model', 'fallback']),
});
