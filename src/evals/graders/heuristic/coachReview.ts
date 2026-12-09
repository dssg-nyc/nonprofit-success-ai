import { reviewDraft } from '../../../agents/coach/review';
import type { CoachReviewRequest, CoachWarning } from '../../../types';
import type { EvalCase, GraderResult } from '../../types';

/**
 * Exact-match grader for the coach's deterministic path (#82): the warnings code raises
 * (above all `personal_data`, which decides whether text may reach a model), one item per
 * check in order, and the fixed L3 tier. Warnings compare as sets, order-free.
 */
export function grade(evalCase: EvalCase): GraderResult {
  const input = evalCase.input as unknown as CoachReviewRequest;
  const expected = evalCase.expected as { warnings: CoachWarning[] };
  const result = reviewDraft(input);

  const got = [...result.warnings].sort();
  const want = [...expected.warnings].sort();
  const warningsMatch = got.length === want.length && got.every((w, i) => w === want[i]);
  const itemsMatch =
    result.items.length === input.checklist.length && result.items.every((it, i) => it.check === input.checklist[i]);
  const tierMatch = result.hitlTier === 'L3';
  const isCorrect = warningsMatch && itemsMatch && tierMatch;

  return {
    caseId: evalCase.id,
    metric: 'coachReview',
    grader: 'heuristic',
    status: 'graded',
    isCorrect,
    score: isCorrect ? 1 : 0,
    reasoning: `warnings=[${got.join(',')}] (expected [${want.join(',')}]), items=${result.items.length}/${input.checklist.length}, tier=${result.hitlTier}`,
    dimensions: { warningsMatch: warningsMatch ? 1 : 0, itemsMatch: itemsMatch ? 1 : 0, tierMatch: tierMatch ? 1 : 0 },
  };
}
