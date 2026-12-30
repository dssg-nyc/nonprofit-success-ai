import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { errorName, log } from '../src/observability/log.js';
import type { UserClient } from './_auth.js';

/**
 * The one door to Salesforce (NPS #52). Salesforce owns relationship data — the people and
 * organizations — and Supabase stores only their ids, so a route that receives a name or
 * an email hands it here and keeps what comes back.
 *
 * Today the other side is the LOCAL-ONLY stand-in, `supabase/migrations/reference/salesforce/schema.sql`: a
 * `salesforce` schema with the same objects and id shapes, reached through its RPCs on
 * the caller's own client. The hosted project has no such schema, so there every call
 * fails `unavailable` and the intake route answers 502 rather than filing an intake with
 * no contact behind it. When the integration lands, the body of each function below
 * switches to the Salesforce REST API under a server-side integration user; the
 * signatures, and every caller, stay as they are.
 *
 * Logs carry the step and a code only: the arguments are the applicant's PII.
 */

/** An 18- or 15-char Salesforce id with a given key prefix (001 Account, 003 Contact). */
const sfId = (prefix: string) => z.string().regex(new RegExp(`^${prefix}[a-zA-Z0-9]{12}([a-zA-Z0-9]{3})?$`));

const applicantSchema = z.object({
  account_id: sfId('001'),
  contact_id: sfId('003'),
});

export interface SalesforceApplicant {
  accountId: string;
  contactId: string;
}

export interface ApplicantFields {
  orgName: string;
  ein?: string;
  contactNameRole: string;
  contactEmail: string;
}

export type SalesforceResult<T> = { ok: true; value: T } | { ok: false; code: string };

/**
 * Stage one of the two-stage recording: upsert the applicant Account (by EIN) and its
 * primary Contact, both unverified, and return their ids. Idempotent — a resubmission
 * gets the same ids back, so a retried intake does not duplicate the relationship record.
 */
export async function upsertApplicant(
  client: UserClient,
  fields: ApplicantFields,
): Promise<SalesforceResult<SalesforceApplicant>> {
  try {
    // The stand-in schema is not in the generated `Database` type (it is not part of the
    // app's schema), so the call goes through an untyped view of the same client and the
    // reply is checked at runtime instead.
    const { data, error } = await (client as unknown as SupabaseClient)
      .schema('salesforce')
      .rpc('upsert_applicant', {
        p_org_name: fields.orgName,
        p_ein: fields.ein ?? null,
        p_contact_name_role: fields.contactNameRole,
        p_contact_email: fields.contactEmail,
      });
    if (error) {
      log('error', 'route_failure', { step: 'salesforce_upsert_applicant', code: error.code ?? 'rpc_failed' });
      return { ok: false, code: 'unavailable' };
    }
    const parsed = applicantSchema.safeParse(data);
    if (!parsed.success) {
      log('error', 'route_failure', { step: 'salesforce_upsert_applicant', code: 'bad_result' });
      return { ok: false, code: 'bad_result' };
    }
    return { ok: true, value: { accountId: parsed.data.account_id, contactId: parsed.data.contact_id } };
  } catch (err) {
    log('error', 'route_failure', { step: 'salesforce_upsert_applicant', code: 'threw', errorName: errorName(err) });
    return { ok: false, code: 'unavailable' };
  }
}

/**
 * Everything the Apply form collected (#84), for the applicant's Lead. The contact is here
 * because a Lead is a person; this object exists only on its way to Salesforce.
 */
export interface LeadFields {
  contactName: string;
  contactEmail: string;
  contactTitle: string;
  orgName: string;
  website: string;
  orgType?: string;
  projectRequirements: string;
  deliverables: readonly string[];
  timeline: string;
  resources: string;
  stakeholders: string;
  impact: string;
  compensation: string;
  scale: string;
  ein?: string;
  /** Read from the website by the route; null when nothing was found. */
  mission: string | null;
  missionSourceUrl: string | null;
}

/**
 * The Lead as Salesforce API names. Standard fields are the ones DSSG's org has on Lead
 * (checked 2026-12-12). The `__c` fields are PROPOSED: an admin creates them in Setup
 * (types in docs/salesforce-lead-fields.md) before the REST adapter sends them. Every
 * answer is also written into `Description`, so a Lead is complete in the org even
 * before the custom fields exist.
 */
export function leadRecord(f: LeadFields): Record<string, string | null> {
  const name = f.contactName.trim().replace(/\s+/g, ' ');
  const space = name.indexOf(' ');
  const firstName = space > 0 ? name.slice(0, space).slice(0, 40) : null;
  const lastName = (space > 0 ? name.slice(space + 1) : name).slice(0, 80);
  const blank = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);
  return {
    FirstName: firstName,
    LastName: lastName,
    Title: f.contactTitle.trim().slice(0, 128),
    Company: f.orgName.trim().slice(0, 255),
    Email: f.contactEmail.trim().toLowerCase(),
    Website: f.website.slice(0, 255),
    LeadSource: 'Web',
    Status: 'New',
    Description: leadDescription(f),
    Organization_Type__c: blank(f.orgType),
    Project_Requirements__c: f.projectRequirements,
    Deliverables__c: f.deliverables.join(';'),
    Expected_Timeline__c: f.timeline,
    References_Resources__c: blank(f.resources),
    Project_Stakeholders__c: f.stakeholders,
    Community_Impact__c: f.impact,
    Volunteer_Compensation__c: f.compensation,
    People_Served__c: blank(f.scale),
    EIN__c: blank(f.ein),
    Mission_Statement__c: f.mission,
    Mission_Source_URL__c: f.missionSourceUrl,
  };
}

/** Every answer as readable text, question by question, for Lead.Description (32,000 max). */
export function leadDescription(f: LeadFields): string {
  const rows: [string, string | null | undefined][] = [
    ['Organization website', f.website],
    ['Type of organization', f.orgType],
    ['EIN', f.ein],
    ['Project requirements', f.projectRequirements],
    ['Deliverables expected', f.deliverables.join(', ')],
    ['Expected timeline & delivery dates', f.timeline],
    ['References or resources', f.resources],
    ['Who else is involved', f.stakeholders],
    ['Who this work impacts', f.impact],
    ['People served per year', f.scale],
    ['Able to compensate volunteers', f.compensation],
    ['Mission (read from the website)', f.mission ? `${f.mission}${f.missionSourceUrl ? ` (source: ${f.missionSourceUrl})` : ''}` : 'Not found on the website'],
  ];
  const text = ['Submitted through the DSSG NYC portal Apply form.', '']
    .concat(rows.filter(([, v]) => v && v.trim()).map(([q, v]) => `${q}:\n${(v as string).trim()}\n`))
    .join('\n');
  return text.slice(0, 32000);
}

const leadSchema = z.object({ lead_id: sfId('00Q') });

/**
 * The applicant's Lead, holding every answer. Idempotent like the applicant upsert: an
 * open (unconverted) Lead with the same email is updated, not duplicated.
 */
export async function upsertLead(client: UserClient, fields: LeadFields): Promise<SalesforceResult<{ leadId: string }>> {
  try {
    const { data, error } = await (client as unknown as SupabaseClient)
      .schema('salesforce')
      .rpc('upsert_lead', { p_lead: leadRecord(fields) });
    if (error) {
      log('error', 'route_failure', { step: 'salesforce_upsert_lead', code: error.code ?? 'rpc_failed' });
      return { ok: false, code: 'unavailable' };
    }
    const parsed = leadSchema.safeParse(data);
    if (!parsed.success) {
      log('error', 'route_failure', { step: 'salesforce_upsert_lead', code: 'bad_result' });
      return { ok: false, code: 'bad_result' };
    }
    return { ok: true, value: { leadId: parsed.data.lead_id } };
  } catch (err) {
    log('error', 'route_failure', { step: 'salesforce_upsert_lead', code: 'threw', errorName: errorName(err) });
    return { ok: false, code: 'unavailable' };
  }
}

// ---------------------------------------------------------------------------
// The REST API (#95). Everything above talks to the local stand-in and belongs to the
// intake route that has no caller; everything below talks to the real org as the
// integration user and is what the scheduled Lead poll (`scout-poll.ts`) uses.
//
// Auth is the OAuth client-credentials flow: a connected app whose "Run As" user is the
// integration user. Three server-only env vars, never `VITE_`:
//   SALESFORCE_LOGIN_URL      the org's My Domain, e.g. https://dssg--dev.sandbox.my.salesforce.com
//   SALESFORCE_CLIENT_ID      the connected app's consumer key
//   SALESFORCE_CLIENT_SECRET  its consumer secret
//
// The poll never selects a Lead's name, email or phone: Scout routes on the answers and
// the contact's title, so no personal data reaches the model, the logs or a portal row.
// ---------------------------------------------------------------------------

const API_VERSION = 'v62.0';
const REQUEST_TIMEOUT_MS = 8_000;

export interface SalesforceConfig {
  loginUrl: string;
  clientId: string;
  clientSecret: string;
}

/**
 * Null when any of the three is missing, or when the login URL is not an https
 * Salesforce host: the secret is posted there, so a mistyped URL must not receive it.
 */
export function salesforceConfig(): SalesforceConfig | null {
  const loginUrl = (process.env.SALESFORCE_LOGIN_URL ?? '').trim().replace(/\/+$/, '');
  const clientId = (process.env.SALESFORCE_CLIENT_ID ?? '').trim();
  const clientSecret = (process.env.SALESFORCE_CLIENT_SECRET ?? '').trim();
  if (!loginUrl || !clientId || !clientSecret) return null;
  if (!isSalesforceUrl(loginUrl)) return null;
  return { loginUrl, clientId, clientSecret };
}

function isSalesforceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /(^|\.)salesforce\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

const tokenSchema = z.object({ access_token: z.string().min(1), instance_url: z.string().min(1) });

interface Session {
  accessToken: string;
  instanceUrl: string;
}

/** One token per warm function instance; dropped and fetched again on a 401. */
let session: Session | null = null;

/** For tests: forget the cached token. */
export function resetSalesforceSession(): void {
  session = null;
}

async function signIn(config: SalesforceConfig): Promise<SalesforceResult<Session>> {
  try {
    const reply = await fetch(`${config.loginUrl}/services/oauth2/token`, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!reply.ok) {
      log('error', 'route_failure', { step: 'salesforce_sign_in', code: 'refused', providerStatus: reply.status });
      return { ok: false, code: 'unauthorized' };
    }
    const parsed = tokenSchema.safeParse(await reply.json());
    if (!parsed.success || !isSalesforceUrl(parsed.data.instance_url)) {
      log('error', 'route_failure', { step: 'salesforce_sign_in', code: 'bad_result' });
      return { ok: false, code: 'bad_result' };
    }
    return {
      ok: true,
      value: { accessToken: parsed.data.access_token, instanceUrl: parsed.data.instance_url.replace(/\/+$/, '') },
    };
  } catch (err) {
    log('error', 'route_failure', { step: 'salesforce_sign_in', code: 'threw', errorName: errorName(err) });
    return { ok: false, code: 'unavailable' };
  }
}

/**
 * One REST call as the integration user. A 401 means the cached token expired: it is
 * dropped and the call is made once more with a new one. The reply body is returned
 * unparsed (null for 204); the caller checks its shape. Error bodies are never logged:
 * Salesforce quotes field values in them.
 */
async function rest(step: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<SalesforceResult<unknown>> {
  const config = salesforceConfig();
  if (!config) return { ok: false, code: 'not_configured' };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!session) {
      const signedIn = await signIn(config);
      if (!signedIn.ok) return signedIn;
      session = signedIn.value;
    }
    try {
      const reply = await fetch(`${session.instanceUrl}/services/data/${API_VERSION}${path}`, {
        method: init.method ?? 'GET',
        headers: {
          authorization: `Bearer ${session.accessToken}`,
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (reply.status === 401 && attempt === 0) {
        session = null;
        continue;
      }
      if (!reply.ok) {
        log('error', 'route_failure', { step, code: 'salesforce_refused', providerStatus: reply.status });
        return { ok: false, code: reply.status === 401 ? 'unauthorized' : 'refused' };
      }
      return { ok: true, value: reply.status === 204 ? null : await reply.json() };
    } catch (err) {
      log('error', 'route_failure', { step, code: 'threw', errorName: errorName(err) });
      return { ok: false, code: 'unavailable' };
    }
  }
  return { ok: false, code: 'unauthorized' };
}

/** A website application as the poll reads it. No name, email or phone. */
export interface ApplicationLead {
  leadId: string;
  orgName: string;
  /** The contact's job title; empty when the Lead has none. */
  contactTitle: string;
  ein: string | null;
  /** The multi-select's values as Salesforce stores them; not yet checked against the form's list. */
  deliverables: string[];
  projectRequirements: string;
  timeline: string;
  resources: string;
  impact: string;
  scale: string;
}

const text = z.string().nullish().transform((v) => (v ?? '').trim());

const leadRowSchema = z.object({
  Id: sfId('00Q'),
  Company: text,
  Title: text,
  EIN__c: text,
  Deliverables__c: text,
  Project_Requirements__c: text,
  Expected_Timeline__c: text,
  References_Resources__c: text,
  Community_Impact__c: text,
  People_Served__c: text,
});

const queryReplySchema = z.object({ records: z.array(z.unknown()) });

const UNROUTED_FIELDS = [
  'Id',
  'Company',
  'Title',
  'EIN__c',
  'Deliverables__c',
  'Project_Requirements__c',
  'Expected_Timeline__c',
  'References_Resources__c',
  'Community_Impact__c',
  'People_Served__c',
];

/**
 * Open application Leads Scout has not routed, oldest first. "Application" is a Lead
 * with deliverables chosen: the volunteer Web-to-Lead form does not set that field, and
 * a long-text field cannot be filtered in SOQL. A Lead whose row does not parse is
 * skipped and counted, not fatal: one odd record must not stop the queue behind it.
 */
export async function listUnroutedLeads(limit: number): Promise<SalesforceResult<{ leads: ApplicationLead[]; skipped: number }>> {
  const count = Math.max(1, Math.min(50, Math.trunc(limit)));
  const soql =
    `SELECT ${UNROUTED_FIELDS.join(', ')} FROM Lead ` +
    'WHERE IsConverted = false AND Deliverables__c != null AND Scout_Routed_At__c = null ' +
    `ORDER BY CreatedDate ASC LIMIT ${count}`;
  const reply = await rest('salesforce_list_unrouted_leads', `/query?q=${encodeURIComponent(soql)}`);
  if (!reply.ok) return reply;
  const parsed = queryReplySchema.safeParse(reply.value);
  if (!parsed.success) {
    log('error', 'route_failure', { step: 'salesforce_list_unrouted_leads', code: 'bad_result' });
    return { ok: false, code: 'bad_result' };
  }
  const leads: ApplicationLead[] = [];
  let skipped = 0;
  for (const record of parsed.data.records) {
    const row = leadRowSchema.safeParse(record);
    if (!row.success) {
      skipped += 1;
      continue;
    }
    leads.push({
      leadId: row.data.Id,
      orgName: row.data.Company,
      contactTitle: row.data.Title,
      ein: row.data.EIN__c.replace(/\D/g, '') || null,
      deliverables: row.data.Deliverables__c.split(';').map((d) => d.trim()).filter(Boolean),
      projectRequirements: row.data.Project_Requirements__c,
      timeline: row.data.Expected_Timeline__c,
      resources: row.data.References_Resources__c,
      impact: row.data.Community_Impact__c,
      scale: row.data.People_Served__c,
    });
  }
  return { ok: true, value: { leads, skipped } };
}

/** Scout's result as it is written to the Lead for staff to review in Salesforce. */
export interface ScoutRouting {
  /** The bucket, or null when Scout could not choose one. */
  route: string | null;
  confidence: string | null;
  tier: 'L2' | 'L3';
  routedAt: Date;
  /** Scout's reasons and reviewer flags. Built from the answers, never from the contact's name. */
  rationale: string;
}

/** The Lead fields the routing is written to (types in docs/salesforce-lead-fields.md). */
export function scoutRoutingRecord(routing: ScoutRouting): Record<string, string> {
  return {
    Scout_Route__c: routing.route ?? 'Needs review',
    Scout_Confidence__c: routing.confidence ?? 'None',
    Scout_Tier__c: routing.tier,
    Scout_Routed_At__c: routing.routedAt.toISOString(),
    Scout_Rationale__c: routing.rationale.slice(0, 4000),
  };
}

/**
 * Write Scout's result to the Lead. Setting `Scout_Routed_At__c` is what takes the Lead
 * out of `listUnroutedLeads()`, so a routing that could not be written is routed again
 * on the next poll rather than lost.
 */
export async function writeScoutRouting(leadId: string, routing: ScoutRouting): Promise<SalesforceResult<null>> {
  if (!sfId('00Q').safeParse(leadId).success) return { ok: false, code: 'bad_id' };
  const reply = await rest('salesforce_write_scout_routing', `/sobjects/Lead/${leadId}`, {
    method: 'PATCH',
    body: scoutRoutingRecord(routing),
  });
  return reply.ok ? { ok: true, value: null } : reply;
}
