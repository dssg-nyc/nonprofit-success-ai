import type { z } from 'zod';
import type {
  scoutApproveRequestSchema,
  scoutApproveResponseSchema,
  scoutIntakeRequestSchema,
  scoutIntakeResponseSchema,
  scoutRegistryLookupSchema,
  scoutRegistrySchema,
  scoutResultSchema,
} from '../schemas/scout.js';
import type { WriteTimestamp } from './domain.js';

export const SCOUT_BUCKETS = [
  'Data Infrastructure',
  'Analytics & Insight',
  'ML / Predictive',
  'Tooling & Automation',
  'Advisory / Strategy',
] as const;
export type ScoutBucket = typeof SCOUT_BUCKETS[number];

export const PRIMARY_NEED_OPTIONS: { value: PrimaryNeed; label: string }[] = [
  { value: 'analyze_data', label: 'We have data and want help analyzing it' },
  { value: 'build_tool', label: 'We need help building a tool, dashboard, or workflow' },
  { value: 'ml_predictive', label: 'We want to build a predictive model or use machine learning' },
  { value: 'organize_data', label: "We have data but it's a mess and we need help organizing it" },
  { value: 'strategy_guidance', label: "We're not sure where to start — we need guidance on our data strategy" },
  { value: 'something_else', label: 'Something else' },
];

/**
 * The Apply form's fixed answers (#84), word for word from DSSG's Google Form "Request for
 * Pro Bono Service & Registration". The values are what the row and the Salesforce Lead
 * store, so a label change here is a data change: 0012_intake_form checks the same lists.
 */
export const ORG_TYPE_OPTIONS = [
  'Borough President Office',
  'NYC Council',
  'NYC Community Board',
  'NYC Go',
  'NYS Assembly',
  'NYS Senate',
  'Community-based Organization',
  'Non-profit Organization',
  '501c6',
  '501c3',
  'Private Company',
  'Other',
] as const;
export type OrgType = typeof ORG_TYPE_OPTIONS[number];

export const DELIVERABLE_OPTIONS = [
  'Map',
  'Website Development',
  'Database Management',
  'UX Research and Design',
  'Front End Development',
  'AI Workflow Automation',
  'Statistical Modeling & Analysis',
  'Dashboard',
  'AI Deployment',
  'Data Science & AB testing',
  'Other',
] as const;
export type Deliverable = typeof DELIVERABLE_OPTIONS[number];

export const COMPENSATION_OPTIONS = [
  'I would like to make a donation',
  'I have a budget for this project',
  'I can endorse DSSG NYC for their work',
  'I am interested in being a sponsor',
  'Other',
] as const;
export type Compensation = typeof COMPENSATION_OPTIONS[number];

/**
 * How the server read the applicant's website for their mission (`api/_website.ts`).
 * `found` is the only status with text; `blocked` means the address was refused
 * (not a public web host) before any request was made.
 */
export const WEBSITE_LOOKUP_STATUSES = ['found', 'not_found', 'unavailable', 'blocked', 'skipped'] as const;
export type WebsiteLookup = typeof WEBSITE_LOOKUP_STATUSES[number];

export type PrimaryNeed =
  | 'analyze_data'
  | 'build_tool'
  | 'ml_predictive'
  | 'organize_data'
  | 'strategy_guidance'
  | 'something_else';

export type ScoutConfidence = 'High' | 'Medium' | 'Low' | null;
export type ScoutCompositeSignal = 'Ready' | 'Conditional' | 'Not Ready';
export type ScoutHitlTier = 'L2' | 'L3';
/** `needs_info` (0010): parked while the applicant answers a question; reviewed like `pending` on approve. */
export type ScoutReviewStatus = 'pending' | 'needs_info' | 'reviewed';
export type ScoutReviewAction = 'approved' | 'edited' | 'redirected';

/** The applicant's IRS registry record (ProPublica), reduced to what Scout and the reviewer read. */
export type ScoutRegistry = z.infer<typeof scoutRegistrySchema>;
/** How the server-side registry lookup went; `matched` is the only status with a record. */
export type ScoutRegistryLookup = z.infer<typeof scoutRegistryLookupSchema>;

export interface ScoutRoutingInput {
  scale: string;
  primary_need: PrimaryNeed;
  primary_need_other?: string;
  problem_description: string;
  current_systems: string;
  contact_name_role: string;
  timeline: string;
  /**
   * The registry record `api/route-intake` looked up before routing. `undefined`: no
   * lookup was attempted (evals, demo, tests); `null`: attempted, nothing matched. Read
   * by the tiebreak and the reviewer flags only — never by the readiness scores.
   */
  registry?: ScoutRegistry | null;
}

/**
 * The routing result, inferred from its wire schema — one definition, so the type and
 * the runtime check on `/api/route-intake` cannot drift. Type-only imports: `schemas/`
 * imports `SCOUT_BUCKETS` from here at runtime, so a value import back would be a cycle.
 */
export type ScoutResult = z.infer<typeof scoutResultSchema>;

/** The form as posted to `/api/route-intake` — the route's input, validated server-side. */
export type ScoutIntakeRequest = z.input<typeof scoutIntakeRequestSchema>;
/** The route's reply: the result as filed (tier derived by `submit_scout_intake`) plus the row id. */
export type ScoutIntakeResponse = z.infer<typeof scoutIntakeResponseSchema>;

/** `POST /api/scout-approve` — the Scout-approve command's input (lifecycle.md §4 row 1). */
export type ScoutApproveRequest = z.input<typeof scoutApproveRequestSchema>;
/** Its reply: the review as filed, the linked business and the `initial_meeting` transition. */
export type ScoutApproveResponse = z.infer<typeof scoutApproveResponseSchema>;

export interface ScoutIntake {
  id: string;
  // intake fields (Tally-equivalent, public write-once)
  org_name: string;
  /**
   * The applicant's contact. Not a `scout_intakes` column (NPS #28): it lives on the
   * Salesforce Contact `salesforceContactId` names. Present on demo intakes and when a
   * caller has read the Contact back; absent on a row straight from the database.
   */
  contact_name_role?: string;
  contact_email?: string;
  /** The applicant's Salesforce Account and primary Contact (`api/_salesforce.ts`). */
  salesforceAccountId?: string;
  salesforceContactId?: string;
  mission: string;
  scale: string;
  primary_need: PrimaryNeed;
  primary_need_other?: string;
  problem_description: string;
  current_systems: string;
  timeline: string;
  referral_source: string;
  submittedAt: WriteTimestamp;
  // scout output fields (public write-once, computed at submit time)
  bucket: ScoutBucket | null;
  confidence: ScoutConfidence;
  rationale: string;
  poc_score: 1 | 2 | 3;
  clarity_score: 1 | 2 | 3;
  foothold_score: 1 | 2 | 3;
  composite_signal: ScoutCompositeSignal;
  flags: string[];
  hitlTier: ScoutHitlTier;
  // review fields (admin-only, written via update)
  reviewStatus: ScoutReviewStatus;
  reviewAction?: ScoutReviewAction;
  finalBucket?: ScoutBucket;
  reviewedBy?: string;
  /** UI-only: the session's email on a review made in this tab (demo, optimistic update). Not stored. */
  reviewedByEmail?: string;
  reviewedAt?: WriteTimestamp;
  reviewNotes?: string;
  onboardingKit?: string;
  // Apply form (#84, 0012_intake_form) — absent on rows filed before it
  salesforceLeadId?: string | null;
  website?: string | null;
  orgType?: OrgType | null;
  deliverables?: Deliverable[];
  resources?: string;
  stakeholders?: string;
  impact?: string;
  compensation?: Compensation | null;
  /** Where `mission` came from: asked (old form), read from the website, or not found. */
  missionSource?: 'applicant' | 'website' | 'none';
  missionSourceUrl?: string | null;
  websiteLookup?: WebsiteLookup;
  // registry enrichment (0011) — absent on demo intakes
  registry?: ScoutRegistry | null;
  registryLookup?: ScoutRegistryLookup;
}
