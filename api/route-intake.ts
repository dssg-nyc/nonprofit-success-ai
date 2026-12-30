import { routingInputFromForm } from "../src/agents/scout/intakeForm.js";
import { routeScoutIntakeWithModel } from "../src/agents/scout/model.js";
import { routeScoutIntake } from "../src/agents/scout/routing.js";
import { GatewayError } from "../src/model/errors.js";
import { errorName, log } from "../src/observability/log.js";
import { scoutIntakeRequestSchema, scoutIntakeResponseSchema } from "../src/schemas/index.js";
import type { ScoutIntakeResponse, ScoutResult, ScoutRoutingInput } from "../src/types/index.js";
import type { Json } from "../src/lib/database.types.js";
import { authenticate } from "./_auth.js";
import type { UserClient } from "./_auth.js";
import { checkModelBudget } from "./_budget.js";
import { withIdempotencyClaim } from "./_idempotency.js";
import { INTAKE_WRITER_NOT_CONFIGURED, fileScoutIntake, findScoutIntakeByKey } from "./_intakeWriter.js";
import { modelKeyConfigured } from "./_env.js";
import { parseJsonBody } from "./_http.js";
import { handler } from "./_request.js";
import { upsertApplicant, upsertLead } from "./_salesforce.js";
import { lookupScoutRegistry } from "./_scoutRegistry.js";
import { readWebsiteMission } from "./_website.js";

export const maxDuration = 30;

/**
 * The public intake, end to end: route the submission (model, else the deterministic
 * heuristic) and file it through `submit_scout_intake()` (0007), the only writer of
 * `scout_intakes`. The browser never writes the row and never chooses the tier: the RPC
 * derives `hitl_tier` from the linked `agent_runs` row, which only the recorder's
 * service role can create, so `L2` cannot be claimed by a client — it can only be
 * earned by a successful model run whose result is still High + Ready.
 *
 * Since 0018 the browser cannot call that function at all: it takes the routing result
 * and the Salesforce ids from its caller, so it is service-role only and this route files
 * through `_intakeWriter.ts`, the one service-role write a handler makes.
 *
 * The form is public, but the route is not: the SPA signs the visitor in anonymously
 * and sends that token, so only sessions Supabase Auth issued (and rate-limited per IP)
 * can reach it. Each session has an hourly budget (`_budget.ts`), counted FIRST, before
 * the website read, the Salesforce writes or the model: a session past its own limit is
 * refused (429) having cost nothing. A budget that is spent for the whole deployment, or
 * that cannot be checked, is not the applicant's doing, so the intake is still filed,
 * routed by the heuristic.
 *
 * One submit, one intake: the request carries an idempotency key, claimed before any
 * work (`_idempotency.ts`). A retried or doubled submit answers from the row already
 * filed. The whole chain runs under one deadline (`DEADLINE_MS`, below `maxDuration`):
 * the best-effort reads give up early, the model gets only the time that is left, and a
 * request that cannot finish answers 504 instead of being cut off mid-write.
 *
 * The response's tier is the one filed, not the one computed: a fallback-routed intake
 * is `L3` whatever the heuristic's confidence, because no run backs it.
 *
 * Before routing, the applicant's IRS registry record is looked up from ProPublica
 * (`_scoutRegistry.ts`, R19) and handed to both routing paths as a fact and to the row
 * with its provenance. The lookup is best-effort: `unavailable` files the intake exactly
 * as it was filed before the record existed.
 *
 * The applicant's name and email are not filed: they go to Salesforce first
 * (`_salesforce.ts`, NPS #52 — an unverified applicant Account and its primary Contact),
 * and the row keeps the two ids. They still reach the router in memory (the POC score
 * reads the contact's role), but never the database. If Salesforce cannot take them the
 * route answers 502 before any model call: an intake with nobody to contact is not one
 * a reviewer can act on.
 *
 * The form (#84) asks DSSG's Google Form questions and no longer asks for a mission: the
 * route reads it from the applicant's website first (`_website.ts`, best-effort), then
 * saves every answer, and the mission, to the applicant's Salesforce Lead (`upsertLead`).
 * A Lead that cannot be saved is a 502 like the Contact. The website's text goes to the
 * row and the Lead for the reviewer, and never into the routing input or the model.
 */

function json(body: unknown, status: number) {
  return Response.json(body, { status });
}

function rpcErrorResponse(code: string | undefined): Response {
  if (code === INTAKE_WRITER_NOT_CONFIGURED) return json({ error: "intake_unavailable" }, 503);
  if (code === "22023" || code === "22P02" || code?.startsWith("23")) {
    return json({ error: "invalid_intake" }, 400);
  }
  return json({ error: "intake_write_failed" }, 502);
}

/** The whole route's time, under the 30 s `maxDuration`. */
export const DEADLINE_MS = 25_000;
/** Kept back for the filing write after the model returns. */
const FILING_RESERVE_MS = 3_000;
/** Less than this left for the model is not worth a call: route by the heuristic. */
const MIN_MODEL_MS = 4_000;

const TIMED_OUT = Symbol("timed_out");

/** `promise`, or `TIMED_OUT` once `ms` have passed. The loser is left to settle unobserved. */
async function within<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  if (ms <= 0) return TIMED_OUT;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(TIMED_OUT), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function timedOut(step: string): Response {
  log("error", "route_failure", { step, code: "intake_timeout" });
  return json({ error: "intake_timeout" }, 504);
}

/** The response for a key already filed, rebuilt from the row (`scout_intake_by_key`). */
function fromStored(data: unknown): ScoutIntakeResponse | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const parsed = scoutIntakeResponseSchema.safeParse({
    bucket: row.bucket ?? null,
    confidence: row.confidence ?? null,
    rationale: row.rationale,
    poc_score: row.poc_score,
    clarity_score: row.clarity_score,
    foothold_score: row.foothold_score,
    composite_signal: row.composite_signal,
    flags: row.flags,
    hitlTier: row.hitl_tier,
    intakeId: row.intake_id,
    routingSource: row.routing_source,
    registry: row.registry ?? null,
    registryLookup: row.registry_lookup,
    websiteLookup: row.website_lookup,
  });
  return parsed.success ? parsed.data : null;
}

/** Null when the key is new; the stored answer, or the reason it could not be read. */
async function replay(idempotencyKey: string): Promise<Response | null> {
  const found = await findScoutIntakeByKey(idempotencyKey);
  if (!found.ok) {
    log("error", "route_failure", { step: "intake_replay_lookup", code: found.code });
    return rpcErrorResponse(found.code === INTAKE_WRITER_NOT_CONFIGURED ? found.code : undefined);
  }
  if (found.data === null || found.data === undefined) return null;
  const stored = fromStored(found.data);
  if (!stored) {
    log("error", "route_failure", { step: "intake_replay_lookup", code: "intake_schema_mismatch" });
    return json({ error: "intake_write_failed" }, 502);
  }
  return json(stored, 200);
}

type IntakeRequest = ReturnType<typeof scoutIntakeRequestSchema.parse>;

export const POST = handler("route-intake", async (request: Request) => {
  const auth = await authenticate(request);
  if (!auth.ok) return auth.response;
  const { client } = auth;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const valid = scoutIntakeRequestSchema.safeParse(parsed.body);
  if (!valid.success) return json({ error: "invalid_input" }, 400);
  const { idempotencyKey } = valid.data;

  const replayed = await replay(idempotencyKey);
  if (replayed) return replayed;

  return withIdempotencyClaim(
    client,
    idempotencyKey,
    () => replay(idempotencyKey),
    () => fileIntake(client, valid.data, Date.now() + DEADLINE_MS),
  );
});

async function fileIntake(client: UserClient, body: IntakeRequest, deadline: number): Promise<Response> {
  const left = () => deadline - Date.now();
  // `ein` is a lookup hint, not a column: the record carries the EIN ProPublica confirmed.
  // The contact fields are split off so the RPC payload below cannot carry them.
  const {
    ein,
    idempotencyKey,
    contact_name: contactName,
    contact_email: contactEmail,
    contact_title: contactTitle,
    ...form
  } = body;

  // The session's budget, before anything is read, written or paid for. It is counted
  // whether or not a model key is configured: it is also the limit on how many intakes
  // one session can file in an hour. The caller's own limit refuses the request; a
  // deployment-wide limit or an uncountable budget only takes the model away.
  const budget = await checkModelBudget(client);
  let modelRefusal: string | null = null;
  if (!budget.ok) {
    if (budget.status === 401) return budget.response;
    if (budget.status === 429 && budget.limit !== "global") return budget.response;
    modelRefusal = budget.status === 429 ? "model_budget_exceeded" : "model_budget_unavailable";
  }

  const siteRead = await within(readWebsiteMission(form.website), left());
  const site = siteRead === TIMED_OUT ? { status: "unavailable" as const, mission: null, sourceUrl: null } : siteRead;

  const applicant = await within(
    upsertApplicant(client, {
      orgName: form.org_name,
      ein,
      contactNameRole: `${contactName}, ${contactTitle}`,
      contactEmail,
    }),
    left(),
  );
  if (applicant === TIMED_OUT) return timedOut("salesforce_applicant");
  if (!applicant.ok) return json({ error: "salesforce_unavailable" }, 502);
  const lead = await within(
    upsertLead(client, {
      contactName,
      contactEmail,
      contactTitle,
      orgName: form.org_name,
      website: form.website,
      orgType: form.org_type,
      projectRequirements: form.project_requirements,
      deliverables: form.deliverables,
      timeline: form.timeline,
      resources: form.resources,
      stakeholders: form.stakeholders,
      impact: form.impact,
      compensation: form.compensation,
      scale: form.scale,
      ein,
      mission: site.mission,
      missionSourceUrl: site.sourceUrl,
    }),
    left(),
  );
  if (lead === TIMED_OUT) return timedOut("salesforce_lead");
  if (!lead.ok) return json({ error: "salesforce_unavailable" }, 502);

  const looked = await within(lookupScoutRegistry(form.org_name, ein), left() - FILING_RESERVE_MS);
  const lookup = looked === TIMED_OUT ? { status: "unavailable" as const, registry: null } : looked;
  // `null` only when the lookup ran and found nothing: `ambiguous` and `unavailable`
  // leave the router as uninformed as a skipped lookup, so neither earns the
  // "no record matched" flag.
  const input: ScoutRoutingInput = routingInputFromForm(
    { ...form, contact_name: contactName, contact_title: contactTitle },
    lookup.status === "matched" || lookup.status === "not_found" ? lookup.registry : undefined,
  );

  // The model routes when it can; on any failure the heuristic does, and the intake
  // carries a flag saying so. The flag is for the reviewer (the review queue shows it),
  // not the applicant — the submitted screen is the same either way.
  let result: ScoutResult;
  let runId: string | null = null;
  const modelMs = left() - FILING_RESERVE_MS;
  if (!modelKeyConfigured()) {
    result = fallback(input, "model_key_missing");
  } else if (modelRefusal) {
    result = fallback(input, modelRefusal);
  } else if (modelMs < MIN_MODEL_MS) {
    result = fallback(input, "deadline_exceeded");
  } else {
    try {
      ({ result, runId } = await routeScoutIntakeWithModel(input, { timeoutMs: modelMs }));
    } catch (err) {
      if (!(err instanceof GatewayError)) {
        log("error", "route_failure", { agent: "scout", step: "routing", errorName: errorName(err) });
      }
      const code = err instanceof GatewayError ? err.code : "model_call_failed";
      result = fallback(input, code);
    }
  }

  const intake: Json = {
    org_name: form.org_name,
    salesforce_account_id: applicant.value.accountId,
    salesforce_contact_id: applicant.value.contactId,
    salesforce_lead_id: lead.value.leadId,
    website: form.website,
    org_type: form.org_type ?? null,
    deliverables: form.deliverables,
    resources: form.resources,
    stakeholders: form.stakeholders,
    impact: form.impact,
    compensation: form.compensation,
    mission: site.mission ?? "",
    mission_source: site.status === "found" ? "website" : "none",
    mission_source_url: site.sourceUrl,
    website_lookup: site.status,
    // The old intake's columns, filled from the form's nearest answers.
    scale: form.scale,
    primary_need: input.primary_need,
    primary_need_other: input.primary_need_other ?? "",
    problem_description: form.project_requirements,
    current_systems: "",
    timeline: form.timeline,
    referral_source: "",
    bucket: result.bucket,
    confidence: result.confidence,
    rationale: result.rationale,
    poc_score: result.poc_score,
    clarity_score: result.clarity_score,
    foothold_score: result.foothold_score,
    composite_signal: result.composite_signal,
    flags: result.flags,
    registry: lookup.registry,
    registry_lookup: lookup.status,
  };
  // A run id is only sent for a model result: the RPC refuses a run that did not
  // succeed, and the fallback's failed run is not the provenance of its result.
  const written = await fileScoutIntake(intake, runId, idempotencyKey);
  const data = written.ok ? written.data : null;
  const filed = scoutIntakeResponseSchema
    .pick({ intakeId: true, hitlTier: true, routingSource: true })
    .safeParse(
      data && typeof data === "object"
        ? {
            intakeId: (data as Record<string, unknown>).intake_id,
            hitlTier: (data as Record<string, unknown>).hitl_tier,
            routingSource: (data as Record<string, unknown>).routing_source,
          }
        : null,
    );
  if (!written.ok || !filed.success) {
    const code = written.ok ? "bad_result" : written.code;
    log("error", "route_failure", { step: "submit_scout_intake", code, runId });
    return rpcErrorResponse(written.ok ? undefined : written.code);
  }

  const response: ScoutIntakeResponse = {
    ...result,
    ...filed.data,
    registry: lookup.registry,
    registryLookup: lookup.status,
    websiteLookup: site.status,
  };
  return json(response, 200);
}

function fallback(input: ScoutRoutingInput, code: string): ScoutResult {
  const routed = routeScoutIntake(input);
  return {
    ...routed,
    // No run backs a fallback result, so the RPC files it as L3; say the same here.
    hitlTier: "L3",
    flags: [...routed.flags, `Routed by the deterministic fallback — model unavailable (${code})`],
  };
}
