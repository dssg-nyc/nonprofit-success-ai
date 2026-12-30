import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listUnroutedLeads,
  resetSalesforceSession,
  salesforceConfig,
  scoutRoutingRecord,
  writeScoutRouting,
} from '../_salesforce';

const LOGIN = 'https://dssg--dev.sandbox.my.salesforce.com';
const INSTANCE = 'https://dssg--dev.sandbox.my.salesforce.com';
const LEAD_ID = '00Q000000000001AAA';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const token = (value = 'token-1') => json({ access_token: value, instance_url: INSTANCE });

type Call = { url: string; init: RequestInit };
function stubFetch(replies: Array<Response | Error>): Call[] {
  const calls: Call[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = replies.shift();
    if (!next) throw new Error('unexpected fetch');
    if (next instanceof Error) throw next;
    return next;
  });
  return calls;
}

const ROUTING = { route: 'Analytics & Insight', confidence: 'High', tier: 'L2' as const, routedAt: new Date('2026-12-30T10:00:00Z'), rationale: 'Because.' };

beforeEach(() => {
  vi.stubEnv('SALESFORCE_LOGIN_URL', `${LOGIN}/`);
  vi.stubEnv('SALESFORCE_CLIENT_ID', 'client-id');
  vi.stubEnv('SALESFORCE_CLIENT_SECRET', 'client-secret');
  vi.stubEnv('LOG_LEVEL', 'silent');
  resetSalesforceSession();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('salesforceConfig (#95)', () => {
  it('reads the three server-only vars and trims the trailing slash', () => {
    expect(salesforceConfig()).toEqual({ loginUrl: LOGIN, clientId: 'client-id', clientSecret: 'client-secret' });
  });

  it('is null when any var is missing', () => {
    vi.stubEnv('SALESFORCE_CLIENT_SECRET', ' ');
    expect(salesforceConfig()).toBeNull();
  });

  it('is null for a login URL that is not an https Salesforce host, so the secret is never posted elsewhere', () => {
    for (const url of ['http://dssg.my.salesforce.com', 'https://salesforce.com.evil.example', 'https://example.org', 'not a url']) {
      vi.stubEnv('SALESFORCE_LOGIN_URL', url);
      expect(salesforceConfig()).toBeNull();
    }
  });
});

describe('listUnroutedLeads (#95)', () => {
  it('signs in with client credentials, then queries open application Leads with no routing', async () => {
    const calls = stubFetch([
      token(),
      json({
        records: [
          {
            Id: LEAD_ID,
            Company: ' Bronx Literacy Fund ',
            Title: 'Program Director',
            EIN__c: '13-1234567',
            Deliverables__c: 'Dashboard;Database Management',
            Project_Requirements__c: 'A dashboard.',
            Expected_Timeline__c: 'Spring',
            References_Resources__c: null,
            Community_Impact__c: 'Adult learners.',
            People_Served__c: null,
          },
        ],
      }),
    ]);

    const result = await listUnroutedLeads(5);

    expect(result).toEqual({
      ok: true,
      value: {
        skipped: 0,
        leads: [
          {
            leadId: LEAD_ID,
            orgName: 'Bronx Literacy Fund',
            contactTitle: 'Program Director',
            ein: '131234567',
            deliverables: ['Dashboard', 'Database Management'],
            projectRequirements: 'A dashboard.',
            timeline: 'Spring',
            resources: '',
            impact: 'Adult learners.',
            scale: '',
          },
        ],
      },
    });
    expect(calls[0].url).toBe(`${LOGIN}/services/oauth2/token`);
    expect(String(calls[0].init.body)).toContain('grant_type=client_credentials');
    const soql = decodeURIComponent(calls[1].url.split('?q=')[1]);
    expect(calls[1].url.startsWith(`${INSTANCE}/services/data/v62.0/query?q=`)).toBe(true);
    expect(soql).toContain('IsConverted = false AND Deliverables__c != null AND Scout_Routed_At__c = null');
    expect(soql).toContain('LIMIT 5');
    expect((calls[1].init.headers as Record<string, string>).authorization).toBe('Bearer token-1');
  });

  it('never selects a name, email or phone', async () => {
    const calls = stubFetch([token(), json({ records: [] })]);
    await listUnroutedLeads(5);
    const soql = decodeURIComponent(calls[1].url.split('?q=')[1]);
    expect(soql).not.toMatch(/\b(FirstName|LastName|Name|Email|Phone|MobilePhone)\b/);
  });

  it('skips a record that does not parse and keeps the rest', async () => {
    stubFetch([token(), json({ records: [{ Id: 'not-a-lead' }, { Id: LEAD_ID, Deliverables__c: 'Map' }] })]);
    const result = await listUnroutedLeads(5);
    expect(result.ok && result.value.skipped).toBe(1);
    expect(result.ok && result.value.leads.map((l) => l.leadId)).toEqual([LEAD_ID]);
  });

  it('reuses the token, and on a 401 signs in once more and retries', async () => {
    const calls = stubFetch([token('old'), json({ records: [] }), new Response('', { status: 401 }), token('new'), json({ records: [] })]);
    expect((await listUnroutedLeads(1)).ok).toBe(true);
    expect((await listUnroutedLeads(1)).ok).toBe(true);
    expect(calls.map((c) => c.url.includes('/oauth2/token'))).toEqual([true, false, false, true, false]);
    expect((calls[4].init.headers as Record<string, string>).authorization).toBe('Bearer new');
  });

  it('answers with a code, never a throw: not configured, sign-in refused, refused, unreachable, bad reply', async () => {
    vi.stubEnv('SALESFORCE_CLIENT_ID', '');
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'not_configured' });
    vi.stubEnv('SALESFORCE_CLIENT_ID', 'client-id');

    stubFetch([new Response('', { status: 400 })]);
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'unauthorized' });
    vi.restoreAllMocks();

    stubFetch([token(), new Response('[{"message":"No such column"}]', { status: 400 })]);
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'refused' });
    vi.restoreAllMocks();

    stubFetch([new TypeError('fetch failed')]);
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'unavailable' });
    vi.restoreAllMocks();

    stubFetch([token(), json({ nope: true })]);
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'bad_result' });
  });

  it('refuses a token reply that points at a non-Salesforce host', async () => {
    const calls = stubFetch([json({ access_token: 't', instance_url: 'https://evil.example' })]);
    expect(await listUnroutedLeads(1)).toEqual({ ok: false, code: 'bad_result' });
    expect(calls).toHaveLength(1);
  });
});

describe('writeScoutRouting (#95)', () => {
  it('PATCHes the five Scout fields on the Lead', async () => {
    const calls = stubFetch([token(), new Response(null, { status: 204 })]);
    expect(await writeScoutRouting(LEAD_ID, ROUTING)).toEqual({ ok: true, value: null });
    expect(calls[1].url).toBe(`${INSTANCE}/services/data/v62.0/sobjects/Lead/${LEAD_ID}`);
    expect(calls[1].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[1].init.body))).toEqual({
      Scout_Route__c: 'Analytics & Insight',
      Scout_Confidence__c: 'High',
      Scout_Tier__c: 'L2',
      Scout_Routed_At__c: '2026-12-30T10:00:00.000Z',
      Scout_Rationale__c: 'Because.',
    });
  });

  it('writes "Needs review" when Scout chose no bucket, and caps the rationale', () => {
    const record = scoutRoutingRecord({ ...ROUTING, route: null, confidence: null, rationale: 'x'.repeat(5000) });
    expect(record.Scout_Route__c).toBe('Needs review');
    expect(record.Scout_Confidence__c).toBe('None');
    expect(record.Scout_Rationale__c).toHaveLength(4000);
  });

  it('refuses an id that is not a Lead id without calling Salesforce', async () => {
    const calls = stubFetch([]);
    expect(await writeScoutRouting("00Q' OR 1=1", ROUTING)).toEqual({ ok: false, code: 'bad_id' });
    expect(await writeScoutRouting('003000000000001AAA', ROUTING)).toEqual({ ok: false, code: 'bad_id' });
    expect(calls).toHaveLength(0);
  });
});
