import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScoutResult, ScoutRoutingInput } from '../../src/types';
import type { ApplicationLead, SalesforceResult, ScoutRouting } from '../_salesforce';

// Three seams are replaced: Salesforce (the list and the write-back), the registry lookup
// and the agent's model path. The deterministic heuristic stays real, so a fallback
// routing here is what the route would really write.
const sf = vi.hoisted(() => ({
  configured: true,
  list: null as unknown,
  writes: [] as Array<{ leadId: string; routing: unknown }>,
  writeOk: (() => true) as (leadId: string) => boolean,
}));
vi.mock('../_salesforce', () => ({
  salesforceConfig: () => (sf.configured ? {} : null),
  listUnroutedLeads: async () => sf.list,
  writeScoutRouting: async (leadId: string, routing: ScoutRouting) => {
    sf.writes.push({ leadId, routing });
    return sf.writeOk(leadId) ? { ok: true, value: null } : { ok: false, code: 'refused' };
  },
}));
vi.mock('../_scoutRegistry', () => ({
  lookupScoutRegistry: async () => ({ status: 'not_found', registry: null }),
}));

const agent = vi.hoisted(() => ({
  inputs: [] as unknown[],
  respond: (async () => {
    throw new Error('respond not set');
  }) as (input: unknown) => Promise<unknown>,
}));
vi.mock('../../src/agents/scout/model', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  routeScoutIntakeWithModel: async (input: unknown) => {
    agent.inputs.push(input);
    return agent.respond(input);
  },
}));

const { GET, MAX_LEADS_PER_RUN, routingRationale } = await import('../scout-poll');
const { GatewayError } = await import('../../src/model/errors');

const lead = (n: number, over: Partial<ApplicationLead> = {}): ApplicationLead => ({
  leadId: `00Q00000000000${n}AAA`,
  orgName: 'Bronx Literacy Fund',
  contactTitle: 'Program Director',
  ein: null,
  deliverables: ['Dashboard'],
  projectRequirements: 'We need a dashboard that shows learner progress across our three sites each month.',
  timeline: 'By March 2027',
  resources: 'Google Sheets',
  impact: 'Adult learners in the Bronx',
  scale: '400 learners a year',
  ...over,
});

const listed = (leads: ApplicationLead[], skipped = 0): SalesforceResult<{ leads: ApplicationLead[]; skipped: number }> => ({
  ok: true,
  value: { leads, skipped },
});

const MODEL_RESULT: ScoutResult = {
  bucket: 'Tooling & Automation',
  confidence: 'High',
  rationale: 'They asked for a dashboard.',
  poc_score: 3,
  clarity_score: 3,
  foothold_score: 2,
  composite_signal: 'Ready',
  flags: [],
  hitlTier: 'L2',
};

const get = (authorization?: string) =>
  GET(new Request('http://localhost/api/scout-poll', { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 'cron-secret');
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'key');
  vi.stubEnv('LOG_LEVEL', 'silent');
  sf.configured = true;
  sf.list = listed([]);
  sf.writes = [];
  sf.writeOk = () => true;
  agent.inputs = [];
  agent.respond = async () => ({ result: MODEL_RESULT, runId: 'run-1' });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/scout-poll (#95)', () => {
  it('503 without CRON_SECRET and 401 without the secret; Salesforce and the model are not touched', async () => {
    sf.list = listed([lead(1)]);
    expect((await get()).status).toBe(401);
    expect((await get('Bearer wrong')).status).toBe(401);
    vi.stubEnv('CRON_SECRET', '');
    expect((await get('Bearer anything')).status).toBe(503);
    expect(sf.writes).toHaveLength(0);
    expect(agent.inputs).toHaveLength(0);
  });

  it('503 salesforce_not_configured when the credentials are missing', async () => {
    sf.configured = false;
    const res = await get('Bearer cron-secret');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'salesforce_not_configured' });
  });

  it('502 when Salesforce cannot list Leads', async () => {
    sf.list = { ok: false, code: 'unavailable' };
    const res = await get('Bearer cron-secret');
    expect(res.status).toBe(502);
    expect(agent.inputs).toHaveLength(0);
  });

  it('200 with nothing to do', async () => {
    const res = await get('Bearer cron-secret');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, found: 0, routed: 0 });
  });

  it('routes each Lead with the model and writes the result back to that Lead', async () => {
    sf.list = listed([lead(1), lead(2)], 1);
    const res = await get('Bearer cron-secret');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, found: 2, skipped: 1, routed: 2, byModel: 2, byFallback: 0, failed: 0, deferred: 0 });
    expect(sf.writes.map((w) => w.leadId)).toEqual([lead(1).leadId, lead(2).leadId]);
    expect(sf.writes[0].routing).toMatchObject({ route: 'Tooling & Automation', confidence: 'High', tier: 'L2' });
    expect((sf.writes[0].routing as ScoutRouting).routedAt).toBeInstanceOf(Date);
  });

  it('gives the model the title and never a name', async () => {
    sf.list = listed([lead(1)]);
    await get('Bearer cron-secret');
    expect((agent.inputs[0] as ScoutRoutingInput).contact_name_role).toBe('Named contact, Program Director');
  });

  it('falls back to the heuristic when the model fails: L3, and flagged for the reviewer', async () => {
    sf.list = listed([lead(1)]);
    agent.respond = async () => {
      throw new GatewayError('model_timeout', 504, 'slow');
    };
    const res = await get('Bearer cron-secret');

    expect(await res.json()).toMatchObject({ ok: true, routed: 1, byModel: 0, byFallback: 1 });
    const routing = sf.writes[0].routing as ScoutRouting;
    expect(routing.tier).toBe('L3');
    expect(routing.rationale).toContain('Routed by the deterministic fallback — model unavailable (model_timeout)');
  });

  it('falls back without calling the model when no model key is set', async () => {
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');
    sf.list = listed([lead(1)]);
    const res = await get('Bearer cron-secret');
    expect(await res.json()).toMatchObject({ routed: 1, byFallback: 1 });
    expect(agent.inputs).toHaveLength(0);
    expect((sf.writes[0].routing as ScoutRouting).tier).toBe('L3');
  });

  it('counts a failed write and carries on; the Lead stays unrouted for the next run', async () => {
    sf.list = listed([lead(1), lead(2)]);
    sf.writeOk = (id) => id !== lead(1).leadId;
    const res = await get('Bearer cron-secret');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, routed: 1, failed: 1 });
  });

  it('502 when Leads were found and none could be written', async () => {
    sf.list = listed([lead(1)]);
    sf.writeOk = () => false;
    const res = await get('Bearer cron-secret');
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ ok: false, routed: 0, failed: 1 });
  });

  it('bounds a run', () => {
    expect(MAX_LEADS_PER_RUN).toBeLessThanOrEqual(10);
  });
});

describe('routingRationale', () => {
  it('carries the reasons, the readiness and each flag', () => {
    expect(routingRationale({ ...MODEL_RESULT, flags: ['Not a 501(c)(3)'] })).toBe(
      'They asked for a dashboard.\n\nReadiness: Ready.\n\nFlags:\n- Not a 501(c)(3)',
    );
    expect(routingRationale(MODEL_RESULT)).toBe('They asked for a dashboard.\n\nReadiness: Ready.');
  });
});
