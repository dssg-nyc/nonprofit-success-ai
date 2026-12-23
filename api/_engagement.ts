import { z } from "zod";
import { Constants } from "../src/lib/database.types.js";
import { log } from "../src/observability/log.js";
import { architectCharterSchema } from "../src/schemas/index.js";
import type { UserClient } from "./_auth.js";

/**
 * The engagement facts the draft routes (Envoy, Chronicle) write from, read through the
 * caller's user-scoped client so RLS decides what is visible. Nothing here comes from
 * the request body: Chronicle's readiness is derived from `status`, `hasPlan` and
 * `eventCount`, and Envoy addresses `orgName`, so a caller who could supply them could
 * get a "ready" story for an empty engagement or a message addressed to the wrong
 * partner. The route still reads the engagement row itself for authority checks; this
 * helper adds the business name, the event count and the linked charter.
 */

export interface EngagementFacts {
  /** `engagements.status` — Chronicle's completion gate. */
  status: string;
  /** `businesses.name` of the engagement's partner. */
  orgName: string;
  /** Whether `engagements.assessment_id` points at an Architect assessment. */
  hasPlan: boolean;
  /** `engagement_events` rows for this engagement. */
  eventCount: number;
  /** From the linked charter, when one exists and parses. */
  planTitle?: string;
  objectives?: string[];
  successCriteria?: string[];
  cadence?: string;
}

/** How many events are summarised, and the longest line (the `ChronicleInput` caps). */
export const EVENT_SUMMARY_MAX_LINES = 10;
export const EVENT_SUMMARY_MAX_CHARS = 200;
export const ACHIEVED_OUTCOME_MAX_CHARS = 300;

/** The columns of an `engagement_events` row the helpers below read. */
export interface EventRow {
  kind: string;
  created_at: string;
  detail: unknown;
}

const STAGES: ReadonlySet<string> = new Set(Constants.public.Enums.engagement_stage);

const KIND_PHRASE: Record<string, string> = {
  milestone_completed: "completed a milestone",
  session_held: "held a session",
  blocker_raised: "raised a blocker",
  note_added: "added a note",
  stage_advanced: "advanced the engagement",
  stage_reverted: "moved the engagement back",
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** `2026-03-04` from a timestamptz string, or null when it does not parse. */
function dayOf(createdAt: string): string | null {
  const t = Date.parse(createdAt);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
}

/**
 * `ChronicleInput.eventSummaries` from `engagement_events` rows (roadmap D48): at most 10
 * lines of at most 200 characters, oldest first, the latest 10 events when there are more.
 *
 * No PII by construction: a line is assembled only from the closed `kind` enum, the
 * calendar day of `created_at` and, for the lifecycle kinds, `detail.from` / `detail.to`
 * when each is a known stage name. Free text never reaches a line: not `detail.text` (a
 * note or session body a person typed), not `detail.reason`, `evidence` or any other key,
 * and not `created_by`. The template writes "the team {line}", so a line is a verb phrase.
 * A row with an unknown kind or an unparseable date is skipped, not guessed at.
 */
export function summariseEvents(rows: readonly EventRow[]): string[] {
  const dated = rows.flatMap((row) => {
    const phrase = KIND_PHRASE[row.kind];
    const day = dayOf(row.created_at);
    return phrase && day ? [{ row, phrase, day, at: Date.parse(row.created_at) }] : [];
  });
  dated.sort((a, b) => a.at - b.at);
  return dated.slice(-EVENT_SUMMARY_MAX_LINES).map(({ row, phrase, day }) => {
    let line = `${phrase} on ${day}`;
    if (row.kind === "stage_advanced" || row.kind === "stage_reverted") {
      const d = isRecord(row.detail) ? row.detail : {};
      if (typeof d.from === "string" && typeof d.to === "string" && STAGES.has(d.from) && STAGES.has(d.to)) {
        line = `${phrase} from ${d.from} to ${d.to} on ${day}`;
      }
    }
    return line.slice(0, EVENT_SUMMARY_MAX_CHARS);
  });
}

/**
 * `ChronicleInput.achievedOutcomes` from `engagement_events` rows (roadmap D46): the
 * `detail.outcome` string of each `milestone_completed` event, trimmed and capped: the
 * latest 10 distinct ones when there are more, returned oldest first (the same window
 * `summariseEvents` keeps). This text is free text a person typed, and a partner may insert
 * a `milestone_completed` event on their own engagement (0003_delivery), so it is
 * unverified partner-supplied data: the draft it lands in is L3, approved by staff. No
 * other kind, key or field is read, so a note's text, a blocker or a lifecycle reason can
 * never become an outcome. Success criteria live on the charter, not here, and the draft
 * additionally drops any line that restates one (`achievedOutcomesOf`, agents/chronicle).
 */
export function achievedOutcomesFromEvents(rows: readonly EventRow[]): string[] {
  const out: string[] = [];
  // Newest first, so the cap drops the oldest results, not the most recent ones.
  for (const row of [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
    if (row.kind !== "milestone_completed" || !isRecord(row.detail)) continue;
    const outcome = row.detail.outcome;
    if (typeof outcome !== "string") continue;
    const text = outcome.trim();
    if (text === "" || text.length > ACHIEVED_OUTCOME_MAX_CHARS || out.includes(text)) continue;
    out.push(text);
    if (out.length === EVENT_SUMMARY_MAX_LINES) break;
  }
  return out.reverse();
}

/** The charter fields the drafts use; the rest of the JSON is ignored, and a malformed one reads as no charter. */
const charterFactsSchema = architectCharterSchema
  .pick({ title: true, objectives: true, successCriteria: true, cadence: true })
  .partial();

export type FactsResult =
  | { ok: true; facts: EngagementFacts }
  | { ok: false; response: Response };

function fail(step: string, code: string | undefined): { ok: false; response: Response } {
  log("error", "route_failure", { step, code: code ?? "no_row" });
  return { ok: false, response: Response.json({ error: "engagement_lookup_failed" }, { status: 502 }) };
}

export async function loadEngagementFacts(
  client: UserClient,
  engagement: { id: string; business_id: string; status: string; assessment_id: string | null },
): Promise<FactsResult> {
  const { data: business, error: bizErr } = await client
    .from("businesses")
    .select("name")
    .eq("id", engagement.business_id)
    .maybeSingle();
  if (bizErr || !business) return fail("business_lookup", bizErr?.code);

  const { count, error: countErr } = await client
    .from("engagement_events")
    .select("id", { count: "exact", head: true })
    .eq("engagement_id", engagement.id);
  if (countErr) return fail("event_count", countErr.code);

  let charter: z.infer<typeof charterFactsSchema> = {};
  if (engagement.assessment_id) {
    const { data: assessment, error: planErr } = await client
      .from("architect_assessments")
      .select("charter")
      .eq("id", engagement.assessment_id)
      .maybeSingle();
    if (planErr) return fail("charter_lookup", planErr.code);
    // An assessment the caller cannot see (or a charter that does not parse) is a plan
    // with no usable facts, not an error: `hasPlan` is the link, the facts are extra.
    const parsed = charterFactsSchema.safeParse(assessment?.charter ?? {});
    if (parsed.success) charter = parsed.data;
  }

  return {
    ok: true,
    facts: {
      status: engagement.status,
      orgName: business.name,
      hasPlan: engagement.assessment_id !== null,
      eventCount: count ?? 0,
      ...(charter.title ? { planTitle: charter.title } : {}),
      ...(charter.objectives?.length ? { objectives: charter.objectives } : {}),
      ...(charter.successCriteria?.length ? { successCriteria: charter.successCriteria } : {}),
      ...(charter.cadence ? { cadence: charter.cadence } : {}),
    },
  };
}

export type ChronicleEventsResult =
  | { ok: true; eventSummaries?: string[]; achievedOutcomes?: string[] }
  | { ok: false; response: Response };

/**
 * What only Chronicle reads from `engagement_events` (D48, D46), through the caller's
 * client so RLS decides which rows are visible (admins of the org, or the engagement's
 * owner; anything else reads as no events, as `eventCount` already does). Separate from
 * `loadEngagementFacts` so Envoy does not pay for two reads it never uses. Rows stay in
 * this function: only the derived lines leave it, and a read error is logged by code alone.
 */
export async function loadChronicleEvents(client: UserClient, engagementId: string): Promise<ChronicleEventsResult> {
  const { data: recent, error: recentErr } = await client
    .from("engagement_events")
    .select("kind, created_at, detail")
    .eq("engagement_id", engagementId)
    .order("created_at", { ascending: false })
    .limit(EVENT_SUMMARY_MAX_LINES);
  if (recentErr) return fail("event_summaries", recentErr.code);

  const { data: completed, error: completedErr } = await client
    .from("engagement_events")
    .select("kind, created_at, detail")
    .eq("engagement_id", engagementId)
    .eq("kind", "milestone_completed")
    .order("created_at", { ascending: false })
    .limit(50);
  if (completedErr) return fail("achieved_outcomes", completedErr.code);

  const eventSummaries = summariseEvents(recent ?? []);
  const achievedOutcomes = achievedOutcomesFromEvents(completed ?? []);
  return {
    ok: true,
    ...(eventSummaries.length ? { eventSummaries } : {}),
    ...(achievedOutcomes.length ? { achievedOutcomes } : {}),
  };
}
