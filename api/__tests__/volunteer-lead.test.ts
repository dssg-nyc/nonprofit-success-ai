import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WEB_TO_LEAD } from '../../src/lib/volunteerProfile';

const user = vi.hoisted(() => ({ current: { id: 'u1', email: 'Friend@Example.org', is_anonymous: false } }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: user.current }, error: null }) } }),
}));

import { POST } from '../volunteer-lead';

const answers = {
  name: 'Test Friend', role: 'Analyst', status: 'Student', location: 'Brooklyn', track: 'Data science',
  expertise: ['DevOps'], experience: '0-1 year', availability: '2-5 hours', conduct: true, contactConsent: true,
};
const post = (body: unknown, token = 'a.b.c') =>
  POST(new Request('http://x/api/volunteer-lead', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }));
const good = { answers, captcha: { response: 'made-up', timestamp: 1 } };
type Send = (url: string, init: { body: URLSearchParams }) => Promise<Response>;
const send = vi.fn<Send>(async () => new Response('', { status: 200 }));

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
  vi.stubGlobal('fetch', send);
  send.mockClear();
  user.current = { id: 'u1', email: 'Friend@Example.org', is_anonymous: false };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('POST /api/volunteer-lead', () => {
  it('posts a Volunteer lead under the account email', async () => {
    expect((await post({ ...good, answers: { ...answers, email: 'someone@else.org' } })).status).toBe(200);
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(WEB_TO_LEAD.action);
    expect(Object.fromEntries(init.body)).toMatchObject({
      lead_source: 'Volunteer', first_name: 'Test', last_name: 'Friend', email: 'friend@example.org',
      company: 'Individual', [WEB_TO_LEAD.customFieldIds.expertise]: 'DevOps',
      [WEB_TO_LEAD.customFieldIds.contactConsent]: '1', 'g-recaptcha-response': 'made-up',
    });
  });

  it('files the volunteer type in the description', async () => {
    expect((await post({ ...good, answers: { ...answers, type: 'Researcher', note: 'Hello' } })).status).toBe(200);
    expect(send.mock.calls[0][1].body.get('description')).toBe('Joined a team by portal invite.\nVolunteer type: Researcher\nHello');
  });

  it('sends nothing without consent, a captcha answer, or a listed option', async () => {
    expect((await post({ ...good, answers: { ...answers, contactConsent: false } })).status).toBe(400);
    expect((await post({ ...good, captcha: { response: '', timestamp: 1 } })).status).toBe(400);
    expect((await post({ ...good, answers: { ...answers, track: 'Astronaut' } })).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a signed-out or anonymous caller', async () => {
    expect((await post(good, 'nope')).status).toBe(401);
    user.current = { id: 'u2', email: '', is_anonymous: true };
    expect((await post(good)).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });
});
