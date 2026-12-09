import type { CoachItem, CoachReview, CoachReviewRequest, CoachWarning } from '../../types/index.js';

/**
 * The coach's deterministic path (#82, phase 3) — the fallback for `model.ts` and what runs
 * when the pasted text holds personal data, which is never sent to a model.
 *
 * It cannot judge prose, so it does not pretend to: every checklist item comes back as
 * `check_yourself`, with the warnings code can actually detect.
 */

// Deliberately broad: a false alarm costs the member one look, a miss sends a donor's
// details to a model provider.
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const PHONE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/;
const PLACEHOLDER = /\[[^\]\n]{2,80}\]/;

export const MIN_REVIEW_WORDS = 15;

/** True when the text looks like it holds an email address, phone number or SSN. */
export function containsPersonalData(text: string): boolean {
  return EMAIL.test(text) || SSN.test(text) || PHONE.test(text);
}

/** The warnings code raises; the model path uses the same list, so the model never sets one. */
export function detectWarnings(text: string): CoachWarning[] {
  const warnings: CoachWarning[] = [];
  if (containsPersonalData(text)) warnings.push('personal_data');
  if (PLACEHOLDER.test(text)) warnings.push('unfilled_placeholders');
  if (text.trim().split(/\s+/).filter(Boolean).length < MIN_REVIEW_WORDS) warnings.push('too_short');
  return warnings;
}

export function reviewDraft(input: CoachReviewRequest): CoachReview {
  const items: CoachItem[] = input.checklist.map((check) => ({
    check,
    status: 'check_yourself',
    note: 'Read the answer with this in mind before you use it.',
  }));
  return { items, warnings: detectWarnings(input.text), hitlTier: 'L3' };
}
