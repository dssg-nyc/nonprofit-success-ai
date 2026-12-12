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
