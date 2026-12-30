import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScoutIntakeRequest, ScoutRegistry, ScoutResult } from '../../src/types';

// Three seams are replaced: Supabase (auth + the user-scoped client's rpc), the agent's
// model path, and global fetch (ProPublica — a 404 by default, so the registry lookup is
// `not_found` unless a test says otherwise). The deterministic heuristic
// (`routeScoutIntake`) stays real, so a fallback response is what the handler would
// really file. No key, no network, no recorder.
type Result = { data: unknown; error: { code?: string; message?: string; status?: number } | null };
const db = vi.hoisted(() => ({
  user: { data: { user: { id: 'anon-user-1' } }, error: null } as Result,
  rpcResults: {} as Record<string, Result>,
  // Per-test behaviour for an rpc (stateful, slow or throwing); wins over `rpcResults`.
  handlers: {} as Record<string, () => Promise<Result>>,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
}));
vi.mock('@supabase/supabase-js', () => {
  const rpc = (schema: string) => async (fn: string, args: Record<string, unknown>) => {
    const name = schema === 'public' ? fn : `${schema}.${fn}`;
    db.rpcCalls.push({ fn: name, args });
    const handler = db.handlers[name];
    if (handler) return handler();
    return db.rpcResults[name] ?? { data: null, error: null };
  };
  return {
    createClient: () => ({
      auth: { getUser: async () => db.user },
      rpc: rpc('public'),
      // The Salesforce stand-in (`_salesforce.ts`) is reached through its own schema.
      schema: (name: string) => ({ rpc: rpc(name) }),
    }),
  };
});

const agent = vi.hoisted(() => ({
  calls: [] as unknown[],
  options: [] as unknown[],
  respond: (async () => {
    throw new Error('respond not set');
  }) as (input: unknown) => Promise<{ result: unknown; runId: string | null }>,
}));
vi.mock('../../src/agents/scout/model', () => ({
  routeScoutIntakeWithModel: async (input: unknown, options: unknown) => {
    agent.calls.push(input);
    agent.options.push(options);
    return agent.respond(input);
  },
}));

// The website reader (`_website.ts`) has its own tests; here it answers what a test sets.
const site = vi.hoisted(() => ({
  calls: [] as string[],
  hang: false,
  result: { status: 'found', mission: 'We teach adults across the Bronx to read.', sourceUrl: 'https://bronxliteracy.org/about' } as {
    status: string;
    mission: string | null;
    sourceUrl: string | null;
  },
}));
vi.mock('../_website', () => ({
  readWebsiteMission: async (url: string) => {
    site.calls.push(url);
    if (site.hang) return new Promise<never>(() => {});
    return site.result;
  },
}));

// The service-role writer (`_intakeWriter.ts`) has its own tests; here it answers what a
// test sets and records what the route filed and looked up.
type Written = { ok: true; data: unknown } | { ok: false; code: string };
const writer = vi.hoisted(() => ({
  file: { ok: true, data: null } as Written,
  find: { ok: true, data: null } as Written,
  fileCalls: [] as Array<{ intake: Record<string, unknown>; runId: string | null; key: string }>,
  findCalls: [] as string[],
  // Overrides, for a writer that keeps state between calls.
  onFile: null as null | ((intake: Record<string, unknown>) => Written),
  onFind: null as null | (() => Written),
}));
vi.mock('../_intakeWriter', () => ({
  INTAKE_WRITER_NOT_CONFIGURED: 'intake_writer_not_configured',
  fileScoutIntake: async (intake: Record<string, unknown>, runId: string | null, key: string) => {
    writer.fileCalls.push({ intake, runId, key });
    return writer.onFile ? writer.onFile(intake) : writer.file;
  },
  findScoutIntakeByKey: async (key: string) => {
    writer.findCalls.push(key);
    return writer.onFind ? writer.onFind() : writer.find;
  },
}));

const { POST, DEADLINE_MS } = await import('../route-intake');
const { GatewayError } = await import('../../src/model/errors');
const { scoutIntakeResponseSchema } = await import('../../src/schemas');
const { routeScoutIntake } = await import('../../src/agents/scout/routing');

const PROPUBLICA = 'https://projects.propublica.org/nonprofits/api/v2';
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
let fetchFn: ReturnType<typeof vi.fn>;
/** ProPublica by path prefix; anything unrouted is its 404. */
const stubProPublica = (routes: Record<string, unknown | (() => Promise<Response>)> = {}) => {
  fetchFn = vi.fn(async (url: string) => {
    const path = url.slice(PROPUBLICA.length);
    for (const [prefix, body] of Object.entries(routes)) {
      if (path.startsWith(prefix)) {
        return typeof body === 'function' ? (body as () => Promise<Response>)() : Response.json(body);
      }
    }
    return Response.json({ error: 'not_found' }, { status: 404 });
  });
  vi.stubGlobal('fetch', fetchFn);
};
const propublicaUrls = () => fetchFn.mock.calls.map((c) => String((c as [string])[0]));
/** The MoMA fixture as Scout stores it. */
const MOMA: ScoutRegistry = {
  ein: '131624100',
  name: 'Museum Of Modern Art',
  city: 'New York',
  state: 'NY',
  nteeCode: 'A510',
  subsectionCode: 3,
  revenue: expect.any(Number) as unknown as number,
  assets: expect.any(Number) as unknown as number,
  latestFilingYear: 2023,
  source: 'propublica',
};

const KEY = 'unit-key-00000001';

const INTAKE: ScoutIntakeRequest = {
  idempotencyKey: KEY,
  contact_name: 'Maria Lopez',
  contact_email: 'maria@example.org',
  org_name: 'Bronx Literacy Fund',
  contact_title: 'Program Director',
  website: 'bronxliteracy.org',
  org_type: '501c3',
  project_requirements:
    'We want to build a predictive model that forecasts which clients are at risk of dropping out of our program so case managers can intervene early.',
  deliverables: ['AI Deployment'],
  timeline: 'this quarter',
  resources: 'Salesforce and a Postgres data warehouse',
  stakeholders: 'Our data manager and two case managers.',
  impact: 'Adult learners in the South Bronx (Community Districts 1-3).',
  compensation: 'I can endorse DSSG NYC for their work',
  scale: 'staff of 30',
};

/** What Scout's router receives for INTAKE (src/agents/scout/intakeForm.ts). */
const ROUTING_INPUT = {
  scale: 'staff of 30',
  primary_need: 'ml_predictive' as const,
  primary_need_other: undefined,
  problem_description: INTAKE.project_requirements,
  current_systems: 'Salesforce and a Postgres data warehouse',
  contact_name_role: 'Maria Lopez, Program Director',
  timeline: 'this quarter',
};

const RESULT: ScoutResult = {
  bucket: 'ML / Predictive',
  confidence: 'High',
  rationale: 'Predictive need with a named owner and real systems.',
  poc_score: 3,
  clarity_score: 3,
  foothold_score: 3,
  composite_signal: 'Ready',
  flags: [],
  hitlTier: 'L2',
};

const INTAKE_ID = '1e238853-fb3e-52a8-bed4-954ab17a8a5d';
const filed = (hitl_tier: 'L2' | 'L3', routing_source: 'ai' | 'derived'): Written => ({
  ok: true,
  data: { intake_id: INTAKE_ID, hitl_tier, routing_source, replayed: false },
});

// An anonymous sign-in's token: the public form has no account, so this is what it sends.
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhbm9uLXVzZXItMSIsImlzX2Fub255bW91cyI6dHJ1ZX0.c2ln';

const post = (body: string, token: string | null = TOKEN) =>
  POST(
    new Request('http://localhost/api/route-intake', {
      method: 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body,
    }),
  );

/** What the route filed, as the writer received it: the intake object, the run or null, the key. */
const submitCalls = () => writer.fileCalls;
const claimCalls = () => db.rpcCalls.filter((c) => c.fn === 'claim_idempotency_key');
const releaseCalls = () => db.rpcCalls.filter((c) => c.fn === 'release_idempotency_key');
/** Every structured log line written to stderr this test, parsed. */
const logged = () =>
  (console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls.map(
    (c) => JSON.parse(String(c[0])) as Record<string, unknown>,
  );
const budgetCalls = () => db.rpcCalls.filter((c) => c.fn === 'check_model_budget');
const salesforceCalls = () => db.rpcCalls.filter((c) => c.fn === 'salesforce.upsert_applicant');
const leadCalls = () => db.rpcCalls.filter((c) => c.fn === 'salesforce.upsert_lead');
const SF_LEAD = '00QDS0000000002AAA';
const SF_ACCOUNT = '001DS0000000002AAA';
const SF_CONTACT = '003DS0000000002AAA';

beforeEach(() => {
  agent.calls = [];
  agent.options = [];
  db.rpcCalls = [];
  db.handlers = {};
  writer.fileCalls = [];
  writer.findCalls = [];
  writer.onFile = null;
  writer.onFind = null;
  writer.find = { ok: true, data: null };
  writer.file = filed('L2', 'ai');
  site.calls = [];
  site.hang = false;
  site.result = { status: 'found', mission: 'We teach adults across the Bronx to read.', sourceUrl: 'https://bronxliteracy.org/about' };
  db.user = { data: { user: { id: 'anon-user-1' } }, error: null };
  db.rpcResults = {
    'salesforce.upsert_applicant': { data: { account_id: SF_ACCOUNT, contact_id: SF_CONTACT }, error: null },
    'salesforce.upsert_lead': { data: { lead_id: SF_LEAD }, error: null },
    check_model_budget: { data: 19, error: null },
    claim_idempotency_key: { data: true, error: null },
    release_idempotency_key: { data: null, error: null },
  };
  vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key');
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'test-key');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  stubProPublica();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/route-intake', () => {
  // The form is public; the route is not. Without a session Supabase Auth issued (the
  // form's anonymous sign-in) nothing is read, no model call is made and no row is written.
  it('401 unauthorized without a bearer token, before the body, the model or the write', async () => {
    const res = await post(JSON.stringify(INTAKE), null);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthorized' });
    expect(res.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect(agent.calls).toHaveLength(0);
    expect(db.rpcCalls).toHaveLength(0);
  });

  it('401 unauthorized when Auth rejects the token', async () => {
    db.user = { data: { user: null }, error: { status: 401 } };
    const res = await post(JSON.stringify(INTAKE));
    expect(res.status).toBe(401);
    expect(agent.calls).toHaveLength(0);
  });

  it('400 invalid_input for a body missing form fields, and no model call', async () => {
    const res = await post(JSON.stringify({ org_name: 'Only a name' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_input' });
    expect(agent.calls).toHaveLength(0);
    expect(db.rpcCalls).toHaveLength(0);
  });

  it('400 invalid_input for a field over its column limit, before the RPC can 23514', async () => {
    const res = await post(JSON.stringify({ ...INTAKE, org_name: 'x'.repeat(257) }));
    expect(res.status).toBe(400);
    expect(db.rpcCalls).toHaveLength(0);
  });

  it('400 invalid_json for a body that is not JSON', async () => {
    const res = await post('{not json');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_json' });
  });

  it('200 with the model result as filed, which satisfies the wire schema', async () => {
    agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    const res = await post(JSON.stringify(INTAKE));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      ...RESULT,
      intakeId: INTAKE_ID,
      routingSource: 'ai',
      registry: null,
      registryLookup: 'not_found',
      websiteLookup: 'found',
    });
    expect(scoutIntakeResponseSchema.safeParse(body).success).toBe(true);
    // The router gets the form's answers in its own shape, and never the website's text.
    expect(agent.calls).toEqual([{ ...ROUTING_INPUT, registry: null }]);
    expect(JSON.stringify(agent.calls)).not.toContain('teach adults');
  });

  it('400 invalid_input for no deliverable, an unknown choice, or a website that is not http(s)', async () => {
    for (const bad of [
      { ...INTAKE, deliverables: [] },
      { ...INTAKE, deliverables: ['Chatbot'] },
      { ...INTAKE, compensation: 'Maybe' },
      { ...INTAKE, org_type: 'Club' },
      { ...INTAKE, website: 'ftp://bronxliteracy.org' },
    ]) {
      const res = await post(JSON.stringify(bad));
      expect(res.status).toBe(400);
    }
    expect(db.rpcCalls).toHaveLength(0);
    expect(site.calls).toHaveLength(0);
  });

  describe('the registry lookup (R19)', () => {
    beforeEach(() => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    });

    it('searches ProPublica by org name before routing, and hands the match to the model, the row and the response', async () => {
      stubProPublica({
        '/search.json': {
          total_results: 1,
          num_pages: 1,
          organizations: [{ ein: 131624100, name: 'Museum Of Modern Art', city: 'New York', state: 'NY', subseccd: 3 }],
        },
        '/organizations/131624100.json': fixture('org-moma'),
      });
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.registryLookup).toBe('matched');
      expect(body.registry).toEqual(MOMA);
      expect(scoutIntakeResponseSchema.safeParse(body).success).toBe(true);
      expect(propublicaUrls()[0]).toContain(`/search.json?q=${encodeURIComponent(INTAKE.org_name)}`);
      expect(agent.calls[0]).toMatchObject({ registry: MOMA });
      expect(submitCalls()[0].intake).toMatchObject({ registry: MOMA, registry_lookup: 'matched' });
    });

    it('with an EIN on the form fetches that organization and never searches; the hint is not filed as a column', async () => {
      stubProPublica({ '/organizations/131624100.json': fixture('org-moma') });
      const res = await post(JSON.stringify({ ...INTAKE, ein: '13-1624100' }));
      expect(res.status).toBe(200);
      expect((await res.json()).registryLookup).toBe('matched');
      expect(propublicaUrls()).toEqual([`${PROPUBLICA}/organizations/131624100.json`]);
      expect(submitCalls()[0].intake).not.toHaveProperty('ein');
    });

    it('400 invalid_input for a malformed EIN, before any lookup', async () => {
      const res = await post(JSON.stringify({ ...INTAKE, ein: '12-34' }));
      expect(res.status).toBe(400);
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it('no record: the router sees null and flags it, the row says not_found', async () => {
      agent.respond = async () => {
        throw new GatewayError('model_timeout', 504, 'timed out');
      };
      writer.file = filed('L3', 'derived');
      const body = await (await post(JSON.stringify(INTAKE))).json();
      expect(body.registryLookup).toBe('not_found');
      expect(body.registry).toBeNull();
      expect(body.flags).toContain('Registry: no IRS record matched the org name — verify nonprofit status');
      expect(submitCalls()[0].intake).toMatchObject({ registry: null, registry_lookup: 'not_found' });
    });

    it('several hits and no name match is ambiguous: no record, no flag, the router is told nothing', async () => {
      stubProPublica({ '/search.json': fixture('search-harlem-ny') });
      const body = await (await post(JSON.stringify({ ...INTAKE, org_name: 'Harlem' }))).json();
      expect(body.registryLookup).toBe('ambiguous');
      expect(agent.calls[0]).toMatchObject({ registry: undefined });
      expect(submitCalls()[0].intake).toMatchObject({ registry: null, registry_lookup: 'ambiguous' });
    });

    it('ProPublica down: the intake is still filed and routed, lookup unavailable, with no org name in any log line', async () => {
      stubProPublica({ '/search.json': () => Promise.resolve(new Response('', { status: 503 })) });
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toMatchObject({ registryLookup: 'unavailable', registry: null, bucket: RESULT.bucket });
      expect(body.flags).not.toContainEqual(expect.stringContaining('Registry:'));
      expect(agent.calls[0]).toMatchObject({ registry: undefined });
      expect(submitCalls()).toHaveLength(1);
      const warned = (console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => String(c[0]));
      expect(warned.some((l) => l.includes('registry_lookup'))).toBe(true);
      expect(JSON.stringify([...warned, ...logged()])).not.toContain('Bronx');
    });
  });

  it('files the row through the intake writer with the form, the result and the run — never a tier', async () => {
    agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    await post(JSON.stringify(INTAKE));

    const [call] = submitCalls();
    expect(call.runId).toBe('run-1');
    expect(call.key).toBe(KEY);
    expect(call.intake).toMatchObject({
      org_name: INTAKE.org_name,
      salesforce_account_id: SF_ACCOUNT,
      salesforce_contact_id: SF_CONTACT,
      salesforce_lead_id: SF_LEAD,
      website: 'https://bronxliteracy.org',
      org_type: '501c3',
      deliverables: ['AI Deployment'],
      resources: INTAKE.resources,
      stakeholders: INTAKE.stakeholders,
      impact: INTAKE.impact,
      compensation: INTAKE.compensation,
      problem_description: INTAKE.project_requirements,
      timeline: INTAKE.timeline,
      scale: INTAKE.scale,
      mission: 'We teach adults across the Bronx to read.',
      mission_source: 'website',
      mission_source_url: 'https://bronxliteracy.org/about',
      website_lookup: 'found',
      primary_need: 'ml_predictive',
      primary_need_other: '',
      bucket: 'ML / Predictive',
      confidence: 'High',
      composite_signal: 'Ready',
      flags: [],
    });
    expect(call.intake).not.toHaveProperty('hitlTier');
    expect(call.intake).not.toHaveProperty('hitl_tier');
    expect(call.intake).not.toHaveProperty('review_status');
    expect(call.intake).not.toHaveProperty('idempotencyKey');
  });

  // NPS #28: the row keeps Salesforce ids only — the name and email go to Salesforce.
  describe('the applicant contact (Salesforce)', () => {
    beforeEach(() => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    });

    it('upserts the applicant in Salesforce first, and files only the ids', async () => {
      await post(JSON.stringify({ ...INTAKE, ein: '13-1624100' }));
      expect(salesforceCalls()).toEqual([
        {
          fn: 'salesforce.upsert_applicant',
          args: {
            p_org_name: INTAKE.org_name,
            p_ein: '131624100',
            p_contact_name_role: 'Maria Lopez, Program Director',
            p_contact_email: INTAKE.contact_email,
          },
        },
      ]);
      const filedIntake = submitCalls()[0].intake as Record<string, unknown>;
      for (const key of ['contact_name', 'contact_title', 'contact_name_role', 'contact_email']) {
        expect(filedIntake).not.toHaveProperty(key);
      }
      expect(JSON.stringify(filedIntake)).not.toContain(INTAKE.contact_email);
      expect(JSON.stringify(filedIntake)).not.toContain('Maria');
    });

    // #84: every answer, and the website's mission, on the applicant's Lead.
    it('saves every answer and the website mission to a Salesforce Lead, by Lead API names', async () => {
      await post(JSON.stringify({ ...INTAKE, ein: '13-1624100' }));
      const [call] = leadCalls();
      expect(call.args.p_lead).toMatchObject({
        FirstName: 'Maria',
        LastName: 'Lopez',
        Title: 'Program Director',
        Company: 'Bronx Literacy Fund',
        Email: 'maria@example.org',
        Website: 'https://bronxliteracy.org',
        LeadSource: 'Web',
        Status: 'New',
        Organization_Type__c: '501c3',
        Project_Requirements__c: INTAKE.project_requirements,
        Deliverables__c: 'AI Deployment',
        Expected_Timeline__c: 'this quarter',
        References_Resources__c: INTAKE.resources,
        Project_Stakeholders__c: INTAKE.stakeholders,
        Community_Impact__c: INTAKE.impact,
        Volunteer_Compensation__c: INTAKE.compensation,
        People_Served__c: 'staff of 30',
        EIN__c: '131624100',
        Mission_Statement__c: 'We teach adults across the Bronx to read.',
        Mission_Source_URL__c: 'https://bronxliteracy.org/about',
      });
      const description = (call.args.p_lead as Record<string, string>).Description;
      for (const answer of [INTAKE.project_requirements, INTAKE.stakeholders, INTAKE.impact, INTAKE.compensation, 'teach adults']) {
        expect(description).toContain(answer);
      }
      expect(site.calls).toEqual(['https://bronxliteracy.org']);
    });

    it('502 salesforce_unavailable when the Lead cannot be saved, before any model call or write', async () => {
      db.rpcResults['salesforce.upsert_lead'] = { data: null, error: { code: 'PGRST202' } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'salesforce_unavailable' });
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(JSON.stringify(logged())).not.toContain(INTAKE.contact_email);
    });

    it('a website with nothing to read still files the intake: no mission, source none', async () => {
      site.result = { status: 'unavailable', mission: null, sourceUrl: null };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      expect((await res.json()).websiteLookup).toBe('unavailable');
      expect(submitCalls()[0].intake).toMatchObject({
        mission: '',
        mission_source: 'none',
        mission_source_url: null,
        website_lookup: 'unavailable',
      });
      expect(leadCalls()[0].args.p_lead).toMatchObject({ Mission_Statement__c: null });
    });

    it('502 salesforce_unavailable when Salesforce refuses, before any model call or write, with no PII logged', async () => {
      db.rpcResults['salesforce.upsert_applicant'] = { data: null, error: { code: 'PGRST106' } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'salesforce_unavailable' });
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(JSON.stringify(logged())).not.toContain(INTAKE.contact_email);
    });

    it('502 salesforce_unavailable when Salesforce answers ids of the wrong shape', async () => {
      db.rpcResults['salesforce.upsert_applicant'] = { data: { account_id: 'nope', contact_id: SF_CONTACT }, error: null };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(submitCalls()).toHaveLength(0);
    });
  });

  // The tier in the response is the tier the RPC filed. The RPC derives it from the run,
  // so a result the handler computed as L2 that the database filed as L3 answers L3.
  it('answers with the tier the database filed, not the one the model path computed', async () => {
    agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    writer.file = filed('L3', 'ai');
    const body = await (await post(JSON.stringify(INTAKE))).json();
    expect(body.hitlTier).toBe('L3');
  });

  it('derives the need from the deliverables; only "Other" goes to review as something_else', async () => {
    agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    await post(JSON.stringify({ ...INTAKE, deliverables: ['Other'] }));
    expect(submitCalls()[0].intake).toMatchObject({ primary_need: 'something_else', primary_need_other: 'Other deliverable' });
    expect(agent.calls[0]).toMatchObject({ primary_need: 'something_else', primary_need_other: 'Other deliverable' });

    agent.calls = [];
    db.rpcCalls = [];
    writer.fileCalls = [];
    await post(JSON.stringify({ ...INTAKE, deliverables: ['Dashboard', 'Map', 'Database Management'] }));
    expect(submitCalls()[0].intake).toMatchObject({ primary_need: 'build_tool', primary_need_other: '' });
    expect(agent.calls[0]).toMatchObject({ primary_need: 'build_tool', primary_need_other: undefined });
  });

  describe('the deterministic fallback', () => {
    it('on a GatewayError files the heuristic result as L3 with a flag, and no run id', async () => {
      agent.respond = async () => {
        throw new GatewayError('model_timeout', 504, 'timed out');
      };
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));

      expect(res.status).toBe(200);
      const body = await res.json();
      // The default ProPublica stub is a 404, so the heuristic ran with `registry: null`.
      const heuristic = routeScoutIntake({ ...ROUTING_INPUT, registry: null });
      expect(body).toEqual({
        ...heuristic,
        hitlTier: 'L3',
        flags: [...heuristic.flags, 'Routed by the deterministic fallback — model unavailable (model_timeout)'],
        intakeId: INTAKE_ID,
        routingSource: 'derived',
        registry: null,
        registryLookup: 'not_found',
        websiteLookup: 'found',
      });
      const [call] = submitCalls();
      expect(call.runId).toBeNull();
      expect(call.intake).toMatchObject({ bucket: heuristic.bucket, flags: expect.arrayContaining([expect.stringContaining('model_timeout')]) });
    });

    it('on any other error files the heuristic result with model_call_failed, and logs the class name', async () => {
      agent.respond = async () => {
        throw new Error('boom');
      };
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      expect((await res.json()).flags.at(-1)).toContain('model_call_failed');
      expect(logged()).toContainEqual(expect.objectContaining({ event: 'route_failure', step: 'routing', errorName: 'Error' }));
    });

    it('without a model key skips the model, still counts the budget, and files the intake', async () => {
      vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      expect((await res.json()).flags.at(-1)).toContain('model_key_missing');
      expect(agent.calls).toHaveLength(0);
      expect(budgetCalls()).toHaveLength(1);
      expect(submitCalls()).toHaveLength(1);
    });
  });

  describe('the model-call budget', () => {
    beforeEach(() => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    });

    it('is checked before the model call, with the deployment limit', async () => {
      vi.stubEnv('MODEL_CALLS_PER_HOUR', '5');
      await post(JSON.stringify(INTAKE));
      expect(budgetCalls()[0]).toEqual({ fn: 'check_model_budget', args: { p_limit: 5 } });
    });

    it('is counted before the website read, the Salesforce writes and the registry lookup', async () => {
      db.rpcResults.check_model_budget = { data: null, error: { code: '53400', message: 'model budget spent for user' } };
      await post(JSON.stringify(INTAKE));
      expect(budgetCalls()).toHaveLength(1);
      expect(site.calls).toHaveLength(0);
      expect(salesforceCalls()).toHaveLength(0);
      expect(fetchFn).not.toHaveBeenCalled();
    });

    // The caller's own hourly limit is also the limit on how many intakes one session
    // can file: it is refused, having cost nothing and filed nothing.
    it("429 when the caller's own hourly limit is spent: returned as is, nothing filed, no Salesforce, no model", async () => {
      db.rpcResults.check_model_budget = { data: null, error: { code: '53400', message: 'model call budget exceeded for this hour' } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({ error: 'model_budget_exceeded' });
      expect(res.headers.get('Retry-After')).toBeTruthy();
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(salesforceCalls()).toHaveLength(0);
      expect(leadCalls()).toHaveLength(0);
      // The claim is given back so a retry after the window does not wait.
      expect(releaseCalls()).toHaveLength(1);
    });

    // The deployment's day is not the applicant's doing: the intake is still filed, by the heuristic.
    it('a deployment-wide limit (message matches /global/) still files the heuristic result with model_budget_exceeded, no model call', async () => {
      db.rpcResults.check_model_budget = { data: null, error: { code: '53400', message: 'global model call budget exceeded' } };
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hitlTier).toBe('L3');
      expect(body.flags.at(-1)).toContain('model_budget_exceeded');
      expect(agent.calls).toHaveLength(0);
      const [call] = submitCalls();
      expect(call.runId).toBeNull();
      expect(call.intake).toMatchObject({ flags: expect.arrayContaining([expect.stringContaining('model_budget_exceeded')]) });
    });

    it('401 unauthorized when the budget RPC cannot identify the caller (42501); nothing filed', async () => {
      db.rpcResults.check_model_budget = { data: null, error: { code: '42501' } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'unauthorized' });
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(salesforceCalls()).toHaveLength(0);
    });

    // Fails closed for the model, not for the applicant: no model call, still filed.
    it('files the heuristic result with model_budget_unavailable, logged as an error, when the budget function is missing (42883); no model call', async () => {
      db.rpcResults.check_model_budget = { data: null, error: { code: '42883' } };
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      expect((await res.json()).flags.at(-1)).toContain('model_budget_unavailable');
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(1);
      expect(submitCalls()[0].runId).toBeNull();
      expect(logged()).toContainEqual(
        expect.objectContaining({ level: 'error', event: 'route_failure', step: 'budget', code: '42883' }),
      );
    });

    it('files the heuristic result with model_budget_unavailable when the budget call throws; no model call', async () => {
      db.handlers.check_model_budget = async () => {
        throw new Error('network');
      };
      writer.file = filed('L3', 'derived');
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      expect((await res.json()).flags.at(-1)).toContain('model_budget_unavailable');
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(1);
    });
  });

  describe('the write', () => {
    beforeEach(() => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
    });

    it('400 invalid_intake when the writer rejects the payload (22023 / 22P02 / 23xxx)', async () => {
      for (const code of ['23514', '22023', '22P02']) {
        writer.file = { ok: false, code };
        const res = await post(JSON.stringify(INTAKE));
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: 'invalid_intake' });
      }
    });

    it('503 intake_unavailable when the service-role writer is not configured', async () => {
      writer.file = { ok: false, code: 'intake_writer_not_configured' };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'intake_unavailable' });
    });

    it('502 intake_write_failed on any other writer error, or a malformed result', async () => {
      writer.file = { ok: false, code: '57P01' };
      expect((await post(JSON.stringify(INTAKE))).status).toBe(502);

      writer.file = { ok: true, data: { nope: true } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'intake_write_failed' });
    });

    it('releases the claim after a failed write, so a retry does not wait', async () => {
      writer.file = { ok: false, code: '57P01' };
      await post(JSON.stringify(INTAKE));
      expect(claimCalls()).toHaveLength(1);
      expect(releaseCalls()).toEqual([{ fn: 'release_idempotency_key', args: { p_key: KEY } }]);
    });
  });

  describe('the idempotency key', () => {
    it('400 invalid_input for a body without idempotencyKey, before any lookup, claim or work', async () => {
      const withoutKey: Partial<ScoutIntakeRequest> = { ...INTAKE };
      delete withoutKey.idempotencyKey;
      const res = await post(JSON.stringify(withoutKey));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_input' });
      expect(writer.findCalls).toHaveLength(0);
      expect(db.rpcCalls).toHaveLength(0);
      expect(agent.calls).toHaveLength(0);
    });

    it('400 invalid_input for a key under 8 or over 200 characters', async () => {
      for (const idempotencyKey of ['short', 'k'.repeat(201)]) {
        expect((await post(JSON.stringify({ ...INTAKE, idempotencyKey }))).status).toBe(400);
      }
      expect(db.rpcCalls).toHaveLength(0);
    });

    it('claims the key before any work, and looks it up first', async () => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      await post(JSON.stringify(INTAKE));
      expect(writer.findCalls[0]).toBe(KEY);
      expect(claimCalls()).toEqual([{ fn: 'claim_idempotency_key', args: { p_key: KEY } }]);
      const order = db.rpcCalls.map((c) => c.fn);
      expect(order.indexOf('claim_idempotency_key')).toBeLessThan(order.indexOf('check_model_budget'));
      expect(order.indexOf('check_model_budget')).toBeLessThan(order.indexOf('salesforce.upsert_applicant'));
    });

    const STORED = {
      intake_id: INTAKE_ID,
      hitl_tier: 'L2',
      routing_source: 'ai',
      bucket: RESULT.bucket,
      confidence: RESULT.confidence,
      rationale: RESULT.rationale,
      poc_score: 3,
      clarity_score: 3,
      foothold_score: 3,
      composite_signal: 'Ready',
      flags: ['a flag'],
      registry: null,
      registry_lookup: 'not_found',
      website_lookup: 'found',
    };

    it('replays a key already filed: 200 from the stored row, with no budget, claim, Salesforce, model or file call', async () => {
      writer.find = { ok: true, data: STORED };
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toEqual({
        bucket: RESULT.bucket,
        confidence: RESULT.confidence,
        rationale: RESULT.rationale,
        poc_score: 3,
        clarity_score: 3,
        foothold_score: 3,
        composite_signal: 'Ready',
        flags: ['a flag'],
        hitlTier: 'L2',
        intakeId: INTAKE_ID,
        routingSource: 'ai',
        registry: null,
        registryLookup: 'not_found',
        websiteLookup: 'found',
      });
      expect(scoutIntakeResponseSchema.safeParse(body).success).toBe(true);
      expect(db.rpcCalls).toEqual([]);
      expect(site.calls).toHaveLength(0);
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it('502 intake_write_failed for a stored row that does not fit the wire schema', async () => {
      writer.find = { ok: true, data: { intake_id: 'nope' } };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'intake_write_failed' });
      expect(db.rpcCalls).toHaveLength(0);
    });

    it('a replay lookup failure is 502 before any other work, 503 when the writer is not configured', async () => {
      writer.find = { ok: false, code: 'PGRST202' };
      const res = await post(JSON.stringify(INTAKE));
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'intake_write_failed' });

      writer.find = { ok: false, code: 'intake_writer_not_configured' };
      const unconfigured = await post(JSON.stringify(INTAKE));
      expect(unconfigured.status).toBe(503);
      expect(await unconfigured.json()).toEqual({ error: 'intake_unavailable' });

      expect(db.rpcCalls).toHaveLength(0);
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
    });

    // Two POSTs on one key: one wins the claim and does the work; the other waits (real
    // 400 ms poll) and answers from the row the winner filed. Both bodies are the row's.
    it('two concurrent posts on one key: one model call, one file call, both 200 with identical bodies', async () => {
      let held = false;
      let stored: unknown = null;
      db.handlers.claim_idempotency_key = async () => {
        const won = !held;
        held = true;
        return { data: won, error: null };
      };
      db.handlers.release_idempotency_key = async () => {
        held = false;
        return { data: null, error: null };
      };
      writer.onFind = () => ({ ok: true, data: stored });
      writer.onFile = (intake) => {
        stored = {
          intake_id: INTAKE_ID,
          hitl_tier: 'L2',
          routing_source: 'ai',
          bucket: intake.bucket,
          confidence: intake.confidence,
          rationale: intake.rationale,
          poc_score: intake.poc_score,
          clarity_score: intake.clarity_score,
          foothold_score: intake.foothold_score,
          composite_signal: intake.composite_signal,
          flags: intake.flags,
          registry: intake.registry,
          registry_lookup: intake.registry_lookup,
          website_lookup: intake.website_lookup,
        };
        return filed('L2', 'ai');
      };
      // Slow enough that the second request reaches its claim while the first holds it.
      agent.respond = async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return { result: RESULT, runId: 'run-1' };
      };

      const [a, b] = await Promise.all([post(JSON.stringify(INTAKE)), post(JSON.stringify(INTAKE))]);
      expect(a.status).toBe(200);
      expect(b.status).toBe(200);
      const [bodyA, bodyB] = [await a.json(), await b.json()];
      expect(bodyA).toEqual(bodyB);
      expect(bodyA).toMatchObject({ intakeId: INTAKE_ID, hitlTier: 'L2', routingSource: 'ai' });
      expect(scoutIntakeResponseSchema.safeParse(bodyA).success).toBe(true);
      expect(agent.calls).toHaveLength(1);
      expect(submitCalls()).toHaveLength(1);
      expect(leadCalls()).toHaveLength(1);
    });
  });

  // One deadline (DEADLINE_MS) for the whole chain. Fake timers drive the clock; nothing waits.
  describe('the deadline', () => {
    const fakeClock = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const delayed = (ms: number, result: Result): (() => Promise<Result>) => () =>
      new Promise((resolve) => setTimeout(() => resolve(result), ms));

    it('exports a deadline under the 30 s maxDuration', () => {
      expect(DEADLINE_MS).toBeLessThan(30_000);
    });

    it('504 intake_timeout when the Salesforce step runs past it: nothing filed, no model, claim released', async () => {
      fakeClock();
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      db.handlers['salesforce.upsert_applicant'] = () => new Promise<Result>(() => {});
      const pending = post(JSON.stringify(INTAKE));
      await vi.advanceTimersByTimeAsync(DEADLINE_MS + 1_000);
      const res = await pending;
      expect(res.status).toBe(504);
      expect(await res.json()).toEqual({ error: 'intake_timeout' });
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
      expect(leadCalls()).toHaveLength(0);
      expect(releaseCalls()).toHaveLength(1);
    });

    it('504 intake_timeout when the Lead upsert runs past it', async () => {
      fakeClock();
      db.handlers['salesforce.upsert_lead'] = () => new Promise<Result>(() => {});
      const pending = post(JSON.stringify(INTAKE));
      await vi.advanceTimersByTimeAsync(DEADLINE_MS + 1_000);
      expect((await pending).status).toBe(504);
      expect(submitCalls()).toHaveLength(0);
    });

    it('a registry lookup that runs past its share is treated as unavailable; with under 7 s left the heuristic routes (deadline_exceeded)', async () => {
      fakeClock();
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      writer.file = filed('L3', 'derived');
      stubProPublica({ '/search.json': () => new Promise<Response>(() => {}) });
      db.handlers['salesforce.upsert_applicant'] = delayed(10_000, {
        data: { account_id: SF_ACCOUNT, contact_id: SF_CONTACT },
        error: null,
      });
      const pending = post(JSON.stringify(INTAKE));
      // 10 s in Salesforce leaves 15 s; the lookup gets 12 s of it, the 3 s filing reserve stays.
      await vi.advanceTimersByTimeAsync(22_000);
      const res = await pending;
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toMatchObject({ registryLookup: 'unavailable', registry: null });
      expect(body.flags.at(-1)).toContain('deadline_exceeded');
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(1);
    });

    it('a website read that never answers uses up the deadline: 504 at the Salesforce step, nothing filed', async () => {
      fakeClock();
      site.hang = true;
      const pending = post(JSON.stringify(INTAKE));
      await vi.advanceTimersByTimeAsync(DEADLINE_MS + 1_000);
      expect((await pending).status).toBe(504);
      expect(leadCalls()).toHaveLength(0);
      expect(submitCalls()).toHaveLength(0);
    });

    it('under 7 s left before the model: routed by the heuristic with deadline_exceeded, no model call, still filed', async () => {
      fakeClock();
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      writer.file = filed('L3', 'derived');
      // 19 s in Salesforce leaves ~6 s; minus the 3 s filing reserve is under the model's 4 s minimum.
      db.handlers['salesforce.upsert_applicant'] = delayed(19_000, {
        data: { account_id: SF_ACCOUNT, contact_id: SF_CONTACT },
        error: null,
      });
      const pending = post(JSON.stringify(INTAKE));
      await vi.advanceTimersByTimeAsync(19_000);
      const res = await pending;
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.hitlTier).toBe('L3');
      expect(body.flags.at(-1)).toContain('deadline_exceeded');
      expect(agent.calls).toHaveLength(0);
      expect(submitCalls()).toHaveLength(1);
      expect(submitCalls()[0].runId).toBeNull();
    });

    it('with time to spare the model gets the time that is left as timeoutMs', async () => {
      agent.respond = async () => ({ result: RESULT, runId: 'run-1' });
      await post(JSON.stringify(INTAKE));
      expect(agent.options).toHaveLength(1);
      const { timeoutMs } = agent.options[0] as { timeoutMs: number };
      expect(timeoutMs).toBeGreaterThan(4_000);
      expect(timeoutMs).toBeLessThanOrEqual(DEADLINE_MS - 3_000);
    });
  });
});
