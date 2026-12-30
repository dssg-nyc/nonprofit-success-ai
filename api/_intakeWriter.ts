import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '../src/lib/database.types.js';
import { errorName, log } from '../src/observability/log.js';

/**
 * The one place a handler writes with the service role: filing a public intake.
 *
 * Until 0018 `submit_scout_intake()` was granted to `anon` and `authenticated`, and it
 * takes the routing result and the applicant's Salesforce ids from its caller. Anyone
 * holding the public anon key could call it directly, past the registry lookup, the
 * budget and this route, and file an intake with any bucket, score or Account id. The
 * function is now service-role only, so the only way in is `/api/route-intake`, which
 * computes those values itself.
 *
 * This is a deliberate, narrow exception to "a handler never escalates to the service
 * role" (`_auth.ts`). The client is not exported and does exactly two things: file an
 * intake under an idempotency key, and read back the one filed under a key. Everything
 * else in the route (the budget, the Salesforce upserts) still runs as the caller.
 */

type ServiceClient = SupabaseClient<Database>;

let cached: ServiceClient | null | undefined;

function serviceClient(): ServiceClient | null {
  if (cached !== undefined) return cached;
  const url = (process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !key) {
    log('error', 'route_failure', { step: 'intake_writer', code: 'intake_writer_not_configured' });
    cached = null;
    return cached;
  }
  try {
    cached = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  } catch (err) {
    log('error', 'route_failure', { step: 'intake_writer', code: 'intake_writer_client_failed', errorName: errorName(err) });
    cached = null;
  }
  return cached;
}

export const INTAKE_WRITER_NOT_CONFIGURED = 'intake_writer_not_configured';

/** `data` is the function's jsonb, unvalidated: the route parses it. `code` is a Postgres code or a local one. */
export type IntakeWriterResult = { ok: true; data: unknown } | { ok: false; code: string };

async function call(run: (client: ServiceClient) => PromiseLike<{ data: unknown; error: { code?: string } | null }>, step: string): Promise<IntakeWriterResult> {
  const client = serviceClient();
  if (!client) return { ok: false, code: INTAKE_WRITER_NOT_CONFIGURED };
  try {
    const { data, error } = await run(client);
    if (error) return { ok: false, code: error.code ?? 'rpc_failed' };
    return { ok: true, data };
  } catch (err) {
    log('error', 'route_failure', { step, code: 'intake_writer_threw', errorName: errorName(err) });
    return { ok: false, code: 'intake_writer_threw' };
  }
}

/** File one intake under `idempotencyKey` (0019 `submit_scout_intake_keyed`). */
export function fileScoutIntake(intake: Json, runId: string | null, idempotencyKey: string): Promise<IntakeWriterResult> {
  return call(
    (client) =>
      client.rpc('submit_scout_intake_keyed', {
        p_intake: intake,
        // Typed non-null by the generator; the function takes null for a fallback-routed intake.
        p_agent_run_id: runId as string,
        p_idempotency_key: idempotencyKey,
      }),
    'submit_scout_intake',
  );
}

/** The routing result already filed under `idempotencyKey`, or `data: null` when the key is new. */
export function findScoutIntakeByKey(idempotencyKey: string): Promise<IntakeWriterResult> {
  return call((client) => client.rpc('scout_intake_by_key', { p_key: idempotencyKey }), 'intake_replay_lookup');
}
