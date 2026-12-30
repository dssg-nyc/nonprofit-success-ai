import { createClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from '../../src/lib/database.types';
import { GatewayError } from '../../src/model/errors';
import type { ScoutIntakeRequest, ScoutResult } from '../../src/types';
import { Cleanup, anonymousSession, jsonRequest, stack } from './_stack';
import type { Stack } from './_stack';

/**
 * `POST /api/route-intake` against the running local stack (`make api-test`): real
 * anonymous sessions, the real `submit_scout_intake_keyed()` (service role, through
 * `_intakeWriter.ts`, so `SUPABASE_SERVICE_ROLE_KEY` must be in the environment, as
 * `make api-test` exports it) and `check_model_budget()` RPCs, rows read back with the
 * service role. The model is the one thing mocked — a run is
 * seeded in `agent_runs` the way the recorder would write it, so the RPC's provenance
 * check (tier from the run, not the payload) is exercised for real. ProPublica is the
 * other thing not reached: its URLs answer 404 so the suite stays offline-safe and every
 * intake files as `registry_lookup = 'not_found'` (the matched path is unit-tested).
 * The website reader is the third (#84): it answers a fixed mission, so the row's
 * website-provenance check runs for real without a network call.
 */

vi.mock('../../src/agents/scout/model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/agents/scout/model')>();
  return { ...actual, routeScoutIntakeWithModel: vi.fn() };
});

vi.mock('../_website', () => ({
  readWebsiteMission: vi.fn(async () => ({
    status: 'found',
    mission: 'We help families keep stable housing across the five boroughs.',
    sourceUrl: 'https://integration-intake.example.test/about',
  })),
}));

import { routeScoutIntakeWithModel } from '../../src/agents/scout/model';
import { POST } from '../route-intake';

const modelMock = vi.mocked(routeScoutIntakeWithModel);

const ORG = 'Integration Intake Org';

/** A fresh key per call, so two posts of `intake()` are two submits unless a test reuses one. */
const intake = (): ScoutIntakeRequest => ({
  idempotencyKey: `int-intake-${crypto.randomUUID()}`,
  contact_name: 'Sam Lee',
  contact_email: 'sam@example.test',
  org_name: ORG,
  contact_title: 'ED',
  website: 'https://integration-intake.example.test',
  org_type: 'Non-profit Organization',
  project_requirements:
    'We collect outcome surveys in spreadsheets and cannot report trends to funders; we want an analysis of what predicts a stable placement.',
  deliverables: ['Statistical Modeling & Analysis'],
  timeline: 'Next quarter',
  resources: 'Google Sheets, Salesforce NPSP',
  stakeholders: 'Our program director and data coordinator.',
  impact: 'Families at risk of eviction, citywide.',
  compensation: 'I can endorse DSSG NYC for their work',
  scale: '400 households a year',
});

const highReady = (): ScoutResult => ({
  bucket: 'Analytics & Insight',
  confidence: 'High',
  rationale: 'Clear analytical need with existing data.',
  poc_score: 3,
  clarity_score: 3,
  foothold_score: 3,
  composite_signal: 'Ready',
  flags: [],
  hitlTier: 'L2',
});

let s: Stack;
let cleanup: Cleanup;
const PROPUBLICA = 'https://projects.propublica.org/nonprofits/api/v2';
const realFetch = globalThis.fetch;
const envBefore = { key: process.env.GOOGLE_GENERATIVE_AI_API_KEY, budget: process.env.MODEL_CALLS_PER_HOUR };

beforeAll(() => {
  s = stack();
  cleanup = new Cleanup(s);
});

afterAll(async () => {
  await cleanup.run_all();
});

beforeEach(() => {
  delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  delete process.env.MODEL_CALLS_PER_HOUR;
  modelMock.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // Supabase goes through fetch too, so only ProPublica is intercepted.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(PROPUBLICA)
      ? Promise.resolve(Response.json({ error: 'not_found' }, { status: 404 }))
      : realFetch(input, init),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (envBefore.key === undefined) delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  else process.env.GOOGLE_GENERATIVE_AI_API_KEY = envBefore.key;
  if (envBefore.budget === undefined) delete process.env.MODEL_CALLS_PER_HOUR;
  else process.env.MODEL_CALLS_PER_HOUR = envBefore.budget;
});

async function session() {
  const anon = await anonymousSession(s);
  cleanup.user(anon.userId);
  return anon;
}

async function seedRun(fields: { status: 'success' | 'fallback'; hitl_tier: 'L2' | 'L3' }) {
  const { data, error } = await s.service
    .from('agent_runs')
    .insert({
      agent: 'scout',
      model: 'integration-model',
      prompt_version: 'scout-routing-int',
      status: fields.status,
      hitl_tier: fields.hitl_tier,
      duration_ms: 1,
      input_tokens: 10,
      output_tokens: 5,
      cost_cents: 0.001,
    })
    .select('id')
    .single();
  if (error || !data) throw new Error(`seedRun: ${error?.message}`);
  return data.id;
}

async function filedRow(intakeId: string) {
  cleanup.intake(intakeId);
  const { data, error } = await s.service
    .from('scout_intakes')
    .select('hitl_tier, routing_source, routing_run_id, routing_model, routing_prompt_version, bucket, confidence, flags, registry, registry_lookup, salesforce_account_id, salesforce_contact_id, salesforce_lead_id, website, org_type, deliverables, stakeholders, impact, compensation, mission, mission_source, mission_source_url, website_lookup, primary_need, problem_description')
    .eq('id', intakeId)
    .single();
  if (error || !data) throw new Error(`filedRow: ${error?.message}`);
  return data;
}

async function countFiled(orgName: string) {
  const { count, error } = await s.service
    .from('scout_intakes')
    .select('id', { count: 'exact', head: true })
    .eq('org_name', orgName);
  if (error) throw new Error(`countFiled: ${error.message}`);
  return count ?? 0;
}

describe('POST /api/route-intake (integration)', () => {
  it('refuses a request with no session: nothing is filed', async () => {
    const res = await POST(jsonRequest('/api/route-intake', intake()));
    expect(res.status).toBe(401);
    expect(modelMock).not.toHaveBeenCalled();
  });

  it('files a fallback-routed intake as L3 / derived when no model key is configured', async () => {
    const { token } = await session();
    const res = await POST(jsonRequest('/api/route-intake', intake(), token));
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBeTruthy();
    const body = await res.json();
    expect(body).toMatchObject({ hitlTier: 'L3', routingSource: 'derived', bucket: 'Analytics & Insight' });
    expect(body.flags.some((f: string) => f.includes('model_key_missing'))).toBe(true);
    expect(modelMock).not.toHaveBeenCalled();

    const row = await filedRow(body.intakeId);
    expect(row).toMatchObject({ hitl_tier: 'L3', routing_source: 'derived', routing_run_id: null });
    expect(body).toMatchObject({ registry: null, registryLookup: 'not_found' });
    expect(row).toMatchObject({ registry: null, registry_lookup: 'not_found' });
  });

  // NPS #28: the contact goes to the Salesforce stand-in, the row keeps its ids.
  it('files the applicant in the Salesforce stand-in and keeps only the ids, idempotently', async () => {
    const { token } = await session();
    const first = await (await POST(jsonRequest('/api/route-intake', intake(), token))).json();
    const second = await (await POST(jsonRequest('/api/route-intake', intake(), token))).json();
    const [a, b] = [await filedRow(first.intakeId), await filedRow(second.intakeId)];
    expect(a.salesforce_account_id).toMatch(/^001[a-zA-Z0-9]{15}$/);
    expect(a.salesforce_contact_id).toMatch(/^003[a-zA-Z0-9]{15}$/);
    expect(a.salesforce_lead_id).toMatch(/^00Q[a-zA-Z0-9]{15}$/);
    expect(b).toMatchObject({
      salesforce_account_id: a.salesforce_account_id,
      salesforce_contact_id: a.salesforce_contact_id,
      // A resubmission updates the same open Lead.
      salesforce_lead_id: a.salesforce_lead_id,
    });
  });

  // #84: the Google Form's answers and the website's mission, filed with their provenance.
  it('files the Apply form answers and the website mission', async () => {
    const { token } = await session();
    const body = await (await POST(jsonRequest('/api/route-intake', intake(), token))).json();
    expect(body.websiteLookup).toBe('found');
    expect(await filedRow(body.intakeId)).toMatchObject({
      website: 'https://integration-intake.example.test',
      org_type: 'Non-profit Organization',
      deliverables: ['Statistical Modeling & Analysis'],
      stakeholders: 'Our program director and data coordinator.',
      impact: 'Families at risk of eviction, citywide.',
      compensation: 'I can endorse DSSG NYC for their work',
      mission: 'We help families keep stable housing across the five boroughs.',
      mission_source: 'website',
      mission_source_url: 'https://integration-intake.example.test/about',
      website_lookup: 'found',
      primary_need: 'analyze_data',
      problem_description: intake().project_requirements,
    });
  });

  it('files a model result as L2 / ai only through a successful L2 run the recorder wrote', async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'integration-test-key';
    const runId = await seedRun({ status: 'success', hitl_tier: 'L2' });
    modelMock.mockResolvedValue({ result: highReady(), runId });
    const { token } = await session();

    const res = await POST(jsonRequest('/api/route-intake', intake(), token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ hitlTier: 'L2', routingSource: 'ai', bucket: 'Analytics & Insight', confidence: 'High' });

    const row = await filedRow(body.intakeId);
    expect(row).toMatchObject({
      hitl_tier: 'L2',
      routing_source: 'ai',
      routing_run_id: runId,
      routing_model: 'integration-model',
      routing_prompt_version: 'scout-routing-int',
    });
  });

  it('the database, not the result, decides the tier: a run recorded as L3 files as L3 even for High + Ready', async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'integration-test-key';
    const runId = await seedRun({ status: 'success', hitl_tier: 'L3' });
    modelMock.mockResolvedValue({ result: highReady(), runId });
    const { token } = await session();

    const res = await POST(jsonRequest('/api/route-intake', intake(), token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.hitlTier).toBe('L3');
    expect((await filedRow(body.intakeId)).hitl_tier).toBe('L3');
  });

  it('a run that did not succeed is refused by the RPC: 400 invalid_intake, nothing filed', async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'integration-test-key';
    const runId = await seedRun({ status: 'fallback', hitl_tier: 'L3' });
    modelMock.mockResolvedValue({ result: highReady(), runId });
    const { token } = await session();
    const org = `${ORG} refused-run`;

    const res = await POST(jsonRequest('/api/route-intake', { ...intake(), org_name: org }, token));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_intake' });
    expect(await countFiled(org)).toBe(0);
  });

  it('a gateway failure files the heuristic result as L3 with no run linked', async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'integration-test-key';
    modelMock.mockRejectedValue(new GatewayError('model_timeout', 504, 'timed out'));
    const { token } = await session();

    const res = await POST(jsonRequest('/api/route-intake', intake(), token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ hitlTier: 'L3', routingSource: 'derived' });
    expect(body.flags.some((f: string) => f.includes('model_timeout'))).toBe(true);
    expect((await filedRow(body.intakeId)).routing_run_id).toBeNull();
  });

  // The caller's own hourly limit is also the limit on intakes per session: the second
  // post is refused 429 before the website, Salesforce or the model, and files nothing.
  it('spends the per-user hourly budget on the real counter and refuses 429 once it is gone, filing nothing', async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'integration-test-key';
    process.env.MODEL_CALLS_PER_HOUR = '1';
    const runId = await seedRun({ status: 'success', hitl_tier: 'L2' });
    modelMock.mockResolvedValue({ result: highReady(), runId });
    const { token } = await session();
    const org = `${ORG} budget ${crypto.randomUUID()}`;

    const first = await POST(jsonRequest('/api/route-intake', { ...intake(), org_name: org }, token));
    expect(first.status).toBe(200);
    cleanup.intake((await first.json()).intakeId);

    const second = await POST(jsonRequest('/api/route-intake', { ...intake(), org_name: org }, token));
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({ error: 'model_budget_exceeded' });
    expect(second.headers.get('Retry-After')).toBeTruthy();
    expect(modelMock).toHaveBeenCalledTimes(1);
    expect(await countFiled(org)).toBe(1);
  });

  // One submit, one intake: the same body and key twice answers from the row filed first.
  it('the same body and key twice returns the same intake and leaves exactly one row under the key', async () => {
    const { token } = await session();
    const body = { ...intake(), org_name: `${ORG} replay ${crypto.randomUUID()}` };

    const first = await POST(jsonRequest('/api/route-intake', body, token));
    expect(first.status).toBe(200);
    const firstBody = await first.json();
    cleanup.intake(firstBody.intakeId);

    const second = await POST(jsonRequest('/api/route-intake', body, token));
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.intakeId).toBe(firstBody.intakeId);
    expect(secondBody).toEqual(firstBody);

    const { data, error } = await s.service
      .from('scout_intakes')
      .select('id')
      .eq('idempotency_key', body.idempotencyKey);
    expect(error).toBeNull();
    expect(data).toEqual([{ id: firstBody.intakeId }]);
    expect(await countFiled(body.org_name)).toBe(1);
  });

  it('400 invalid_input without an idempotencyKey: nothing filed', async () => {
    const { token } = await session();
    const withoutKey: Partial<ScoutIntakeRequest> = { ...intake(), org_name: `${ORG} no key` };
    delete withoutKey.idempotencyKey;
    const res = await POST(jsonRequest('/api/route-intake', withoutKey, token));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_input' });
    expect(await countFiled(`${ORG} no key`)).toBe(0);
  });

  // 0018: the writer takes the routing result and the Salesforce ids from its caller, so a
  // browser holding the public anon key must not be able to call it.
  it('a session cannot call submit_scout_intake directly: 42501, nothing filed', async () => {
    const { token } = await session();
    const org = `${ORG} direct ${crypto.randomUUID()}`;
    const payload = {
      org_name: org,
      salesforce_account_id: '001DS0000000002AAA',
      salesforce_contact_id: '003DS0000000002AAA',
      mission: 'x',
      scale: '1',
      primary_need: 'analyze_data',
      problem_description: 'x',
      current_systems: 'x',
      timeline: 'x',
      referral_source: 'x',
      bucket: 'Analytics & Insight',
      confidence: 'High',
      rationale: 'x',
      poc_score: 3,
      clarity_score: 3,
      foothold_score: 3,
      composite_signal: 'Ready',
      flags: [],
    };
    const asUser = createClient<Database>(s.url, s.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const asAnon = createClient<Database>(s.url, s.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const client of [asUser, asAnon]) {
      const { error } = await client.rpc('submit_scout_intake', { p_intake: payload });
      expect(error?.code).toBe('42501');
      const keyed = await client.rpc('submit_scout_intake_keyed', {
        p_intake: payload,
        p_agent_run_id: null as unknown as string,
        p_idempotency_key: `int-direct-${crypto.randomUUID()}`,
      });
      expect(keyed.error?.code).toBe('42501');
    }
    expect(await countFiled(org)).toBe(0);
  });

  it('rejects an invalid body before any session, model or database work', async () => {
    const { token } = await session();
    const org = `${ORG} invalid`;
    const res = await POST(jsonRequest('/api/route-intake', { ...intake(), org_name: org, contact_email: '' }, token));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_input' });
    expect(await countFiled(org)).toBe(0);
  });
});
