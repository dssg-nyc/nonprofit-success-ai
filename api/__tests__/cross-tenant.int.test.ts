import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '../../src/lib/database.types';
import { GatewayError } from '../../src/model/errors';
import type { ArchitectPlanRequest } from '../../src/types';
import {
  Cleanup,
  business,
  engagement,
  getRequest,
  intake,
  jsonRequest,
  partnerSession,
  stack,
  staffSession,
} from './_stack';
import type { Stack } from './_stack';

/**
 * The cross-tenant boundary through `/api` (#99, task 1), against the running local stack
 * (`make api-test`). `supabase/tests/cross_tenant*.test.sql` prove it at the database; this
 * file proves no route widens it: every handler acts as the caller, so one nonprofit's
 * session must not read, draft from or move another's rows by naming their ids.
 *
 * Tenants:
 *   partnerA, partnerB  two nonprofits in the same organization, each owning one business
 *                       with one open engagement (the shape production has: every partner
 *                       is a `member` of the DSSG org)
 *   staff               admin of that organization (the positive control)
 *   otherStaff          admin of a second organization
 *
 * The three model paths are mocked and must never be reached by a refused request: a
 * cross-tenant call that spent model quota before its 404 would still be a leak.
 */

vi.mock('../../src/agents/envoy/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/agents/envoy/model')>();
  return { ...actual, draftEnvoyWithModel: vi.fn() };
});
vi.mock('../../src/agents/chronicle/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/agents/chronicle/model')>();
  return { ...actual, draftChronicleWithModel: vi.fn() };
});
vi.mock('../../src/agents/architect/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/agents/architect/model')>();
  return { ...actual, enrichWithModel: vi.fn() };
});

import { enrichWithModel } from '../../src/agents/architect/model';
import { draftChronicleWithModel } from '../../src/agents/chronicle/model';
import { draftEnvoyWithModel } from '../../src/agents/envoy/model';
import { POST as architectPlan } from '../architect-plan';
import { POST as chronicleDraft } from '../chronicle-draft';
import { POST as engagementTransition } from '../engagement-transition';
import { POST as envoyDraft } from '../envoy-draft';
import { GET as pulseHealth } from '../pulse-health';
import { POST as scoutApprove } from '../scout-approve';

const envoyModel = vi.mocked(draftEnvoyWithModel);
const chronicleModel = vi.mocked(draftChronicleWithModel);
const architectModel = vi.mocked(enrichWithModel);

const ANSWERS: ArchitectPlanRequest['answers'] = {
  q1_org_context: 'Food bank serving three boroughs.',
  q2_org_size: '25 staff',
  q3_poc: 'Operations director',
  q4_collection_scope: 'partial',
  q5_data_locations: 'Salesforce and spreadsheets',
  q6_system_integration: 'some_share',
  q7_integration_familiarity: 'somewhat_familiar',
  q8_quality_confidence: 'mixed',
  q9_current_decisions: 'Delivery routes',
  q10_wished_decisions: 'Where demand will spike',
  q11_decision_empowerment: 'leadership_managers',
  q12_reporting_to: 'Board, city funders',
  q13_reporting_automation: 'semi_automated',
  q14_tools: ['crm_case_tool', 'spreadsheets'],
  q15_staff_confidence: 'some_adhoc',
  q16_budget_speed: 'requires_approval',
  q17a_wish_list: 'A demand forecast',
  q17b_biggest_worry: 'Data quality',
  q18_past_blockers: 'No analyst',
};

interface Tenant {
  userId: string;
  token: string;
  businessId: string;
  engagementId: string;
}

let s: Stack;
let cleanup: Cleanup;
let staff: { userId: string; token: string; organizationId: string };
let otherStaff: { userId: string; token: string; organizationId: string };
let partnerA: Tenant;
let partnerB: Tenant;
/** An intake approved into `staff`'s organization: no longer in the shared, org-less pool. */
let intakeId: string;

const key = () => `int-xt-${crypto.randomUUID()}`;

async function tenant(organizationId: string): Promise<Tenant> {
  const session = await partnerSession(s, organizationId);
  cleanup.user(session.userId);
  const businessId = await business(s, session.userId, organizationId);
  const engagementId = await engagement(s, businessId, session.userId, organizationId);
  return { ...session, businessId, engagementId };
}

/** A client that reads as `token`'s user, through RLS, the way a handler does. */
const asUser = (token: string) =>
  createClient<Database>(s.url, s.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

/**
 * The drafts and approvals on an engagement, read as the organization's staff: the service
 * role holds no privilege on the draft tables (0004_drafts), and staff see every draft in
 * their organization. A refused request must leave all three at zero.
 */
async function draftsFor(engagementId: string): Promise<{ communications: number; chronicle: number; approvals: number }> {
  const client = asUser(staff.token);
  const [communications, chronicle, approvals] = await Promise.all([
    client.from('communications').select('id').eq('engagement_id', engagementId),
    client.from('chronicle_drafts').select('id').eq('engagement_id', engagementId),
    client.from('approvals').select('id').eq('entity_id', engagementId),
  ]);
  for (const r of [communications, chronicle, approvals]) {
    if (r.error || !r.data) throw new Error(`draftsFor: ${r.error?.code} ${r.error?.message}`);
  }
  return {
    communications: communications.data?.length ?? -1,
    chronicle: chronicle.data?.length ?? -1,
    approvals: approvals.data?.length ?? -1,
  };
}

beforeAll(async () => {
  s = stack();
  cleanup = new Cleanup(s);
  staff = await staffSession(s);
  cleanup.user(staff.userId);
  cleanup.organization(staff.organizationId);
  otherStaff = await staffSession(s);
  cleanup.user(otherStaff.userId);
  cleanup.organization(otherStaff.organizationId);
  partnerA = await tenant(staff.organizationId);
  partnerB = await tenant(staff.organizationId);

  const filed = await intake(s);
  cleanup.user(filed.userId);
  cleanup.intake(filed.intakeId);
  intakeId = filed.intakeId;
  const approved = await scoutApprove(
    jsonRequest('/api/scout-approve', { intakeId, idempotencyKey: key(), organizationId: staff.organizationId }, staff.token),
  );
  if (approved.status !== 201) throw new Error(`cross-tenant setup: scout-approve answered ${approved.status}`);
});

afterAll(async () => {
  await cleanup.run_all();
});

beforeEach(() => {
  envoyModel.mockReset();
  chronicleModel.mockReset();
  architectModel.mockReset();
});

describe('cross-tenant: GET /api/pulse-health', () => {
  it('answers a nonprofit for its own engagement (positive control)', async () => {
    const res = await pulseHealth(getRequest(`/api/pulse-health?engagementId=${partnerA.engagementId}`, partnerA.token));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ engagementId: partnerA.engagementId });
  });

  it('is a 404 for another nonprofit in the same organization', async () => {
    const res = await pulseHealth(getRequest(`/api/pulse-health?engagementId=${partnerA.engagementId}`, partnerB.token));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });

  it('is a 404 for staff of another organization', async () => {
    const res = await pulseHealth(getRequest(`/api/pulse-health?engagementId=${partnerA.engagementId}`, otherStaff.token));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });
});

describe.each([
  { name: 'envoy-draft', route: envoyDraft, model: envoyModel, extra: { occasion: 'check_in' } },
  { name: 'chronicle-draft', route: chronicleDraft, model: chronicleModel, extra: {} },
])('cross-tenant: POST /api/$name', ({ name, route, model, extra }) => {
  const post = (engagementId: string, token: string) =>
    route(jsonRequest(`/api/${name}`, { engagementId, idempotencyKey: key(), ...extra }, token));

  it('is a 404 for another nonprofit, with no model call and nothing saved', async () => {
    const res = await post(partnerA.engagementId, partnerB.token);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'engagement_not_found' });
    expect(model).not.toHaveBeenCalled();
    expect(await draftsFor(partnerA.engagementId)).toEqual({ communications: 0, chronicle: 0, approvals: 0 });
  });

  it('is a 404 for staff of another organization, with no model call and nothing saved', async () => {
    const res = await post(partnerA.engagementId, otherStaff.token);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'engagement_not_found' });
    expect(model).not.toHaveBeenCalled();
    expect(await draftsFor(partnerA.engagementId)).toEqual({ communications: 0, chronicle: 0, approvals: 0 });
  });

  it('is a 403 for the nonprofit on its own engagement: drafting is staff work', async () => {
    const res = await post(partnerA.engagementId, partnerA.token);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
    expect(model).not.toHaveBeenCalled();
    expect(await draftsFor(partnerA.engagementId)).toEqual({ communications: 0, chronicle: 0, approvals: 0 });
  });
});

describe('cross-tenant: POST /api/envoy-draft (positive control)', () => {
  it('drafts for staff of the engagement\'s organization, and the draft stays invisible to both nonprofits', async () => {
    envoyModel.mockRejectedValue(new GatewayError('model_key_missing', 503, 'no key'));
    const res = await envoyDraft(
      jsonRequest('/api/envoy-draft', { engagementId: partnerB.engagementId, occasion: 'check_in', idempotencyKey: key() }, staff.token),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ engagementId: partnerB.engagementId, source: 'fallback', hitlTier: 'L3' });
    expect(await draftsFor(partnerB.engagementId)).toMatchObject({ communications: 1, approvals: 1 });

    // An unapproved draft is staff's: neither the nonprofit it is about nor its neighbour
    // reads it, and nor does another organization's staff.
    for (const token of [partnerB.token, partnerA.token, otherStaff.token]) {
      const { data, error } = await asUser(token).from('communications').select('id').eq('id', body.draftId);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
  });
});

describe('cross-tenant: POST /api/engagement-transition', () => {
  const post = (businessId: string, token: string) =>
    engagementTransition(
      jsonRequest(
        '/api/engagement-transition',
        { businessId, toStage: 'budget_check', reason: 'Contract signed (attested)', idempotencyKey: key() },
        token,
      ),
    );

  const stagesOf = async (businessId: string) => {
    const { data, error } = await s.service.from('engagements').select('stage, status').eq('business_id', businessId);
    if (error) throw new Error(`stagesOf: ${error.message}`);
    return data;
  };

  it('is a 404 for another nonprofit, and the engagement does not move', async () => {
    const res = await post(partnerA.businessId, partnerB.token);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'business_not_found' });
    expect(await stagesOf(partnerA.businessId)).toEqual([{ stage: 'initial_meeting', status: 'in_progress' }]);
  });

  it('is a 403 for the nonprofit on its own business: a partner cannot advance its own stage', async () => {
    const res = await post(partnerA.businessId, partnerA.token);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
    expect(await stagesOf(partnerA.businessId)).toEqual([{ stage: 'initial_meeting', status: 'in_progress' }]);
  });
});

describe('cross-tenant: the intake routes', () => {
  const plan = (token: string) =>
    architectPlan(jsonRequest('/api/architect-plan', { scoutIntakeId: intakeId, idempotencyKey: key(), answers: ANSWERS }, token));
  const approve = (token: string) =>
    scoutApprove(jsonRequest('/api/scout-approve', { intakeId, idempotencyKey: key(), finalBucket: 'Tooling & Automation' }, token));

  const reviewOf = async () => {
    const { data, error } = await s.service
      .from('scout_intakes')
      .select('review_status, final_bucket, organization_id')
      .eq('id', intakeId)
      .single();
    if (error) throw new Error(`reviewOf: ${error.message}`);
    return data;
  };

  it('architect-plan is a 404 for a nonprofit and for another organization\'s staff, with no model call', async () => {
    for (const token of [partnerA.token, otherStaff.token]) {
      const res = await plan(token);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'intake_not_found' });
    }
    expect(architectModel).not.toHaveBeenCalled();
    const { count } = await s.service.from('architect_assessments').select('id', { count: 'exact', head: true }).eq('id', intakeId);
    expect(count).toBe(0);
  });

  it('scout-approve is a 404 for a nonprofit and for another organization\'s staff, and the review is unchanged', async () => {
    const before = await reviewOf();
    expect(before).toMatchObject({ review_status: 'reviewed', organization_id: staff.organizationId });
    for (const token of [partnerA.token, otherStaff.token]) {
      const res = await approve(token);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'intake_not_found' });
    }
    expect(await reviewOf()).toEqual(before);
  });
});
