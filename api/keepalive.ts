import { agentAlertStatus } from '../src/observability/recorder.js';

import { supabasePublicConfig } from './_env.js';
import { handler } from './_request.js';

/**
 * Keeps a free-tier Supabase project from pausing after a week without activity. Vercel
 * Cron calls it twice a week (vercel.json). Unlike `health`, which probes Auth only, this
 * asks PostgREST for a row, so the database itself does work. The read runs as the anon
 * role, which holds no grant on `users`: Postgres refuses it (42501) and nothing is exposed.
 * That refusal is the database answering, so it counts as alive. Until 2026-12-30 it was
 * treated as a failure and this route answered 503 on every call.
 *
 * It also reports whether any agent is over its error or fallback threshold (`agents`, from
 * `agent_alert_status()`, 0020; #137). That read uses the recorder's service-role client and
 * returns a status and agent names only. `agents` is null when it could not be read. The
 * daily `agent-alert` workflow calls this route with the cron secret and raises the alert.
 *
 * Vercel sends `Authorization: Bearer $CRON_SECRET` on cron calls when that env var is
 * set. Any other caller is refused, so the route cannot be used as a public trigger.
 */

const PROBE_TIMEOUT_MS = 5_000;
const PERMISSION_DENIED = '42501';

/** The database answered: a row set, or Postgres itself refusing the anon role. */
async function databaseAnswered(res: Response): Promise<boolean> {
  if (res.ok) return true;
  if (res.status !== 401 && res.status !== 403) return false;
  const body: unknown = await res.json().catch(() => null);
  return typeof body === 'object' && body !== null && 'code' in body && body.code === PERMISSION_DENIED;
}

export const GET = handler('keepalive', async (request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return Response.json({ error: 'cron_not_configured' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const config = supabasePublicConfig();
  if (!config) return Response.json({ error: 'supabase_not_configured' }, { status: 503 });

  try {
    const res = await fetch(`${config.url.replace(/\/$/, '')}/rest/v1/users?select=id&limit=1`, {
      headers: { apikey: config.anonKey, authorization: `Bearer ${config.anonKey}` },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!(await databaseAnswered(res))) return Response.json({ ok: false }, { status: 503 });
    return Response.json({ ok: true, agents: await agentAlertStatus() });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
});
