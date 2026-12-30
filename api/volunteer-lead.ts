import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { log } from '../src/observability/log.js';
import { WEB_TO_LEAD, profileError, webToLeadEntries } from '../src/lib/volunteerProfile.js';
import { authenticate, bearerToken } from './_auth.js';
import { supabasePublicConfig } from './_env.js';
import { parseJsonBody } from './_http.js';
import { handler } from './_request.js';

export const maxDuration = 15;

const bodySchema = z.object({
  answers: z.record(z.string(), z.union([z.string().max(2000), z.array(z.string().max(80)).max(20), z.boolean()])),
  captcha: z.object({ response: z.string().min(1).max(4000), timestamp: z.number().int().positive() }),
});

/**
 * POST /api/volunteer-lead — files the signed-in volunteer's intake as a Salesforce Lead
 * through Web-to-Lead (#108). No Salesforce credential is involved: the org requires a
 * reCAPTCHA answer, which Salesforce itself verifies. Nothing is stored here and the
 * answers are never logged. Web-to-Lead answers 200 even when it discards a post, so
 * success here means "handed to Salesforce", not "seen in Salesforce".
 */
export const POST = handler('volunteer-lead', async (request: Request) => {
  const auth = await authenticate(request);
  if (!auth.ok) return auth.response;

  const json = await parseJsonBody(request);
  if (!json.ok) return json.response;
  const parsed = bodySchema.safeParse(json.body);
  if (!parsed.success || profileError(parsed.data.answers)) {
    return Response.json({ error: 'invalid_input' }, { status: 400 });
  }

  // The Lead's email is the account's own, so nobody can file a Lead for someone else.
  const config = supabasePublicConfig()!;
  const { data } = await createClient(config.url, config.anonKey, { auth: { persistSession: false } }).auth.getUser(
    bearerToken(request)!,
  );
  const email = data.user?.email;
  if (!email || data.user?.is_anonymous) return Response.json({ error: 'email_required' }, { status: 403 });

  try {
    const reply = await fetch(WEB_TO_LEAD.action, {
      method: 'POST',
      body: new URLSearchParams(webToLeadEntries(parsed.data.answers, email, parsed.data.captcha)),
      redirect: 'manual',
      signal: AbortSignal.timeout(8_000),
    });
    if (reply.status >= 400) {
      log('error', 'route_failure', { step: 'volunteer_lead', code: 'salesforce_refused', providerStatus: reply.status });
      return Response.json({ error: 'salesforce_unavailable' }, { status: 502 });
    }
  } catch {
    log('error', 'route_failure', { step: 'volunteer_lead', code: 'salesforce_unreachable' });
    return Response.json({ error: 'salesforce_unavailable' }, { status: 502 });
  }
  return Response.json({ ok: true });
});
