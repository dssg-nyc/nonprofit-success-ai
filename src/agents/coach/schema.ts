import { z } from 'zod';
import { PARTNER_DATA_NOTICE, field, partnerDataBlock } from '../../guardrails/partnerData.js';
import { COACH_ITEM_STATUSES } from '../../schemas/coach.js';
import type { CoachReviewRequest } from '../../types/index.js';

/**
 * The model's half of a review: a status and a note per checklist item, by index. The
 * check text, the warnings and the tier are stamped by code (`model.ts`), so the model can
 * neither rewrite the checklist nor clear a privacy warning.
 */
export const COACH_NOTE_MAX = 400;

export const coachModelSchema = z.object({
  items: z
    .array(
      z.object({
        index: z.number().int().min(0),
        status: z.enum(COACH_ITEM_STATUSES),
        note: z.string().min(1).max(COACH_NOTE_MAX),
      }),
    )
    .min(1),
});

export function buildCoachPrompt(input: CoachReviewRequest): string {
  return [
    'You are a supportive coach helping a nonprofit staff member check an answer an AI tool gave them, before they use it.',
    'Review the answer against each numbered check. For each, return its index, a status and a short note (one or two sentences, plain language, addressed to the member as "you").',
    'Statuses: "looks_ok" when the answer clearly meets the check; "needs_attention" when it clearly does not, or has a specific problem — say what; "check_yourself" when only the member can know (for example, whether a statistic matches its source).',
    'Never claim a fact is true or false: you cannot see their sources. Do not rewrite the answer. Return exactly one item per check.',
    PARTNER_DATA_NOTICE,
    '',
    `Lesson: ${input.lessonTitle}`,
    'Checks:',
    ...input.checklist.map((c, i) => `${i}. ${c}`),
    '',
    ...partnerDataBlock([field('AI answer to review', input.text)]),
  ].join('\n');
}
