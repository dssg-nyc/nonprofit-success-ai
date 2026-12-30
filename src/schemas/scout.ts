import { z } from "zod";
import {
  COMPENSATION_OPTIONS,
  DELIVERABLE_OPTIONS,
  ORG_TYPE_OPTIONS,
  SCOUT_BUCKETS,
  WEBSITE_LOOKUP_STATUSES,
} from "../types/index.js";

const SCORE = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/**
 * The Scout routing result as it crosses `/api/route-intake`. The agent's model-facing
 * schema (`agents/scout/schema.ts` `scoutModelSchema`) derives from this one, not the
 * reverse: agents depend on schemas, so schemas must not import agents.
 */
export const scoutResultSchema = z.object({
  bucket: z.enum(SCOUT_BUCKETS).nullable().nonoptional(),
  confidence: z.enum(["High", "Medium", "Low"]).nullable().nonoptional(),
  rationale: z.string(),
  poc_score: SCORE,
  clarity_score: SCORE,
  foothold_score: SCORE,
  composite_signal: z.enum(["Ready", "Conditional", "Not Ready"]),
  flags: z.array(z.string()),
  hitlTier: z.enum(["L2", "L3"]),
});

/**
 * The applicant's IRS registry record, as `api/_scoutRegistry.ts` reduces a ProPublica
 * organization (`nonprofitDetailSchema`) to what Scout and the reviewer use. Looked up
 * server-side from `org_name` (or the form's optional EIN) before routing; `source` is
 * the provenance the row keeps. Revenue and assets come from the newest extracted
 * filing, else the IRS master file; null when neither has a figure.
 */
export const scoutRegistrySchema = z.object({
  ein: z.string().regex(/^\d{9}$/),
  name: z.string(),
  city: z.string(),
  state: z.string(),
  nteeCode: z.string().nullable(),
  /** 501(c) subsection, e.g. 3 for 501(c)(3). */
  subsectionCode: z.number().nullable(),
  revenue: z.number().nullable(),
  assets: z.number().nullable(),
  /** Tax year of the newest filing ProPublica holds (with or without extracted data). */
  latestFilingYear: z.number().nullable(),
  source: z.literal("propublica"),
});

/**
 * What the lookup found. `matched` is the only status with a record; `skipped` is the
 * column default for rows written before the lookup existed and for demo intakes.
 */
export const scoutRegistryLookupSchema = z.enum([
  "matched",
  "not_found",
  "ambiguous",
  "unavailable",
  "skipped",
]);

/**
 * The applicant's website as the form takes it: a web address, `https://` added when the
 * applicant left off the scheme. Any other scheme (`ftp:`, `javascript:`) is kept, so the
 * http(s) check below refuses it rather than burying it under `https://`. Only http(s); whether the host may be fetched is the website
 * reader's decision (`api/_website.ts`), made server-side.
 */
const websiteSchema = z
  .string()
  .trim()
  .min(3)
  .max(2048)
  .transform((s) => (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[a-z0-9.-]+:\d/i.test(s) ? s : `https://${s}`))
  .pipe(z.url({ protocol: /^https?$/ }));

const longAnswer = (min: number) => z.string().trim().min(min).max(2000);

/**
 * The whole intake as `/api/route-intake` takes it (#84): the questions of DSSG's Google
 * Form "Request for Pro Bono Service & Registration", plus the optional EIN and people
 * served. There is no mission question: the route reads it from `website`. Lengths
 * mirror the column checks (0001_core, 0012_intake_form), so a too-long answer is a 400
 * here, not a 23514 from the RPC. The contact fields go to Salesforce, never the row.
 */
export const scoutIntakeRequestSchema = z.object({
  contact_name: z.string().trim().min(1).max(120),
  contact_email: z.email().trim().max(80),
  org_name: z.string().trim().min(1).max(255),
  contact_title: z.string().trim().min(1).max(128),
  website: websiteSchema,
  org_type: z.enum(ORG_TYPE_OPTIONS).optional(),
  project_requirements: longAnswer(1),
  deliverables: z.array(z.enum(DELIVERABLE_OPTIONS)).min(1).max(DELIVERABLE_OPTIONS.length)
    .transform((list) => [...new Set(list)]),
  timeline: z.string().trim().min(1).max(500),
  resources: z.string().trim().max(2000).default(""),
  stakeholders: longAnswer(1),
  impact: longAnswer(1),
  compensation: z.enum(COMPENSATION_OPTIONS),
  /** Optional: about how many people the org serves a year. */
  scale: z.string().trim().max(500).default(""),
  /** Optional: the org's EIN, dashes allowed. Given, the registry lookup skips the name search. */
  ein: z
    .string()
    .trim()
    .transform((s) => s.replace(/-/g, ""))
    .pipe(z.string().regex(/^\d{9}$/))
    .optional(),
  /**
   * Client-generated per form submit (design-system.md §8.1). A retried or doubled submit
   * returns the intake already filed under the key, with no second Lead, model call or row.
   */
  idempotencyKey: z.string().min(8).max(200),
});

/** How the website read went, and what it read (`api/_website.ts`). */
export const websiteLookupSchema = z.enum(WEBSITE_LOOKUP_STATUSES);

/** What the route returns: the routing result as filed, plus the row it created. */
export const scoutIntakeResponseSchema = scoutResultSchema.extend({
  intakeId: z.guid(),
  routingSource: z.enum(["ai", "derived"]),
  /** The registry record filed with the row, and how the lookup went. */
  registry: scoutRegistrySchema.nullable(),
  registryLookup: scoutRegistryLookupSchema,
  /** How the server read the applicant's website for their mission. */
  websiteLookup: websiteLookupSchema,
});

/**
 * `POST /api/scout-approve` — the Scout-approve command (lifecycle.md §4 row 1), one
 * call to `approve_scout_intake()` (0008): review a pending intake (or take one the
 * queue reviewed approved/edited), create the linked business if absent, and open
 * `initial_meeting` through `transition_engagement()` under `idempotencyKey`.
 */
export const scoutApproveRequestSchema = z.object({
  intakeId: z.guid(),
  /** Client-generated per user action (design-system.md §8.1); a replay returns the original. */
  idempotencyKey: z.string().min(8).max(128),
  /** The reviewer's bucket. Omitted keeps Scout's (`approved`); different reviews as `edited`. */
  finalBucket: z.enum(SCOUT_BUCKETS).optional(),
  /** Reviewer notes, saved only when this call performs the review. */
  reviewNotes: z.string().trim().max(2000).optional(),
  businessType: z.enum(["nonprofit", "small_business"]).optional(),
  /** Which organization to file under when the intake has none and the caller administers several. */
  organizationId: z.guid().optional(),
  /**
   * Reopen a declined (`redirected`) intake and approve it (0010). Off, a declined intake is
   * refused with `guard_unmet`; reopening is an explicit act, recorded in the audit row.
   */
  reopen: z.boolean().optional(),
});

export const scoutApproveResponseSchema = z.object({
  intakeId: z.guid(),
  businessId: z.guid(),
  /** False when the intake already had a business (a replay, or a prior partial run). */
  businessCreated: z.boolean(),
  reviewAction: z.enum(["approved", "edited"]),
  finalBucket: z.enum(SCOUT_BUCKETS),
  /** True when this call reopened a declined intake (`reopen` was sent and applied). */
  reopened: z.boolean(),
  /** The `initial_meeting` row `transition_engagement()` opened. */
  engagementId: z.guid(),
  eventId: z.guid(),
  transitionedAt: z.iso.datetime({ offset: true }),
  /** True when the idempotency key had been used and this is the original result. */
  replayed: z.boolean(),
});
