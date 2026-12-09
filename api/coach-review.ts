import { reviewWithModel } from "../src/agents/coach/model.js";
import { containsPersonalData, reviewDraft } from "../src/agents/coach/review.js";
import { GatewayError } from "../src/model/errors.js";
import { errorName, log } from "../src/observability/log.js";
import { coachReviewRequestSchema, coachReviewResponseSchema } from "../src/schemas/index.js";
import type { CoachReviewResponse } from "../src/types/index.js";
import { authenticate } from "./_auth.js";
import { checkModelBudget } from "./_budget.js";
import { modelKeyConfigured } from "./_env.js";
import { parseJsonBody } from "./_http.js";
import { handler } from "./_request.js";

/**
 * POST /api/coach-review — the Learning Hub's "Try it here" coach (#82, phase 3).
 *
 * Reviews an AI tool's answer, pasted by a signed-in member, against the lesson's
 * checklist. Feedback only: nothing is saved but the gateway's `agent_runs` telemetry row,
 * which never holds the text.
 *
 * The model call is OFF unless COACH_AI_ENABLED=true: by default no tokens are spent.
 *
 * Text that looks like it holds personal data (email, phone, SSN) is never sent to the
 * model: the route answers from the deterministic review, whose `personal_data` warning
 * tells the member why. Any model failure — a missing key included — falls back the same
 * way and answers 200 with `source: 'fallback'`.
 *
 * Anonymous sessions (the public intake's token) are refused: the coach is for members.
 */

export const maxDuration = 30;

/**
 * The coach's model call spends Gemini quota, so it is off unless a deployment turns it on
 * with COACH_AI_ENABLED=true (server-only; #82). Off, every review is the deterministic one.
 */
export function coachAiEnabled(): boolean {
  return process.env.COACH_AI_ENABLED === "true";
}

const json = (body: unknown, status: number) => Response.json(body, { status });

function respond(body: CoachReviewResponse): Response {
  const checked = coachReviewResponseSchema.safeParse(body);
  if (!checked.success) {
    log("error", "route_failure", { agent: "coach", step: "response_schema", code: "coach_schema_mismatch" });
    return json({ error: "review_failed" }, 502);
  }
  return json(checked.data, 200);
}

export const POST = handler("coach-review", async (request: Request) => {
  const auth = await authenticate(request);
  if (!auth.ok) return auth.response;
  if (auth.isAnonymous) return json({ error: "forbidden" }, 403);

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const valid = coachReviewRequestSchema.safeParse(parsed.body);
  if (!valid.success) return json({ error: "invalid_input" }, 400);
  const input = valid.data;

  if (!coachAiEnabled() || containsPersonalData(input.text) || !modelKeyConfigured()) {
    return respond({ ...reviewDraft(input), source: "fallback" });
  }

  const budget = await checkModelBudget(auth.client);
  if (!budget.ok) return budget.response;

  try {
    const { review } = await reviewWithModel(input);
    return respond({ ...review, source: "model" });
  } catch (err) {
    if (!(err instanceof GatewayError)) {
      log("error", "route_failure", { agent: "coach", step: "review", errorName: errorName(err) });
    }
    return respond({ ...reviewDraft(input), source: "fallback" });
  }
});
