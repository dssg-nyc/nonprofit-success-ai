import { routingInputFromLead } from '../src/agents/scout/intakeForm.js';
import { routeScoutIntakeWithModel } from '../src/agents/scout/model.js';
import { routeScoutIntake } from '../src/agents/scout/routing.js';
import { GatewayError } from '../src/model/errors.js';
import { errorName, log } from '../src/observability/log.js';
import type { ScoutResult, ScoutRoutingInput } from '../src/types/index.js';
import { modelKeyConfigured } from './_env.js';
import { handler } from './_request.js';
import { listUnroutedLeads, salesforceConfig, writeScoutRouting, type ApplicationLead } from './_salesforce.js';
import { lookupScoutRegistry } from './_scoutRegistry.js';

export const maxDuration = 60;

/**
 * GET /api/scout-poll — how a website application reaches Scout (#95).
 *
 * Applications are filed on the DSSG website as Salesforce Leads. Vercel Cron calls this
 * route (vercel.json); it asks Salesforce for application Leads with no routing yet, runs
 * Scout on each, and writes the route, confidence, tier, time and reasons back to the
 * Lead. Staff review the routing there, in Salesforce. Nothing is written to the portal's
 * tables: a Lead has no Account or Contact until staff approve it, and the routing's
 * record is the Lead itself. The model call is still one `agent_runs` row.
 *
 * Idempotent on the Lead: a routed Lead carries `Scout_Routed_At__c` and is not listed
 * again. If the write-back fails the Lead stays unrouted and the next run routes it again.
 *
 * Every agent rule holds here as on the old intake route: the model routes when it can
 * and the deterministic heuristic does otherwise, flagged for the reviewer; the HITL tier
 * is derived in `routeScoutIntakeWithModel()`, and a fallback routing is always L3.
 *
 * No personal data is read: the Lead's name, email and phone are not selected, so they
 * cannot reach the prompt, the logs or the rationale.
 *
 * Cost bound: there is no signed-in caller, so the per-user hourly budget does not apply.
 * `MAX_LEADS_PER_RUN` is the limit instead, with one run a day.
 *
 * Guarded like `keepalive`: only a caller holding `CRON_SECRET` gets past the first line.
 */

export const MAX_LEADS_PER_RUN = 5;
/** The whole run's time, under `maxDuration`. */
const DEADLINE_MS = 50_000;
/** Not worth starting another Lead with less than this left; it waits for the next run. */
const MIN_LEAD_MS = 12_000;
/** Kept back for the write to Salesforce after the model returns. */
const WRITE_RESERVE_MS = 9_000;
const REGISTRY_MS = 6_000;
const MODEL_MS = 20_000;

const TIMED_OUT = Symbol('timed_out');

async function within<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(TIMED_OUT), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function fallback(input: ScoutRoutingInput, code: string): ScoutResult {
  const routed = routeScoutIntake(input);
  return {
    ...routed,
    hitlTier: 'L3',
    flags: [...routed.flags, `Routed by the deterministic fallback — model unavailable (${code})`],
  };
}

/** Scout's reasons and its reviewer flags, as one text for the Lead. */
export function routingRationale(result: ScoutResult): string {
  const flags = result.flags.length > 0 ? `\n\nFlags:\n${result.flags.map((f) => `- ${f}`).join('\n')}` : '';
  return `${result.rationale}\n\nReadiness: ${result.composite_signal}.${flags}`;
}

async function routeLead(lead: ApplicationLead, msLeft: number): Promise<{ result: ScoutResult; source: 'model' | 'fallback' }> {
  const looked = await within(lookupScoutRegistry(lead.orgName, lead.ein ?? undefined), REGISTRY_MS);
  const lookup = looked === TIMED_OUT ? { status: 'unavailable' as const, registry: null } : looked;
  const input = routingInputFromLead(
    lead,
    lookup.status === 'matched' || lookup.status === 'not_found' ? lookup.registry : undefined,
  );

  if (!modelKeyConfigured()) return { result: fallback(input, 'model_key_missing'), source: 'fallback' };
  const modelMs = Math.min(MODEL_MS, msLeft - REGISTRY_MS - WRITE_RESERVE_MS);
  if (modelMs < 4_000) return { result: fallback(input, 'deadline_exceeded'), source: 'fallback' };
  try {
    const { result } = await routeScoutIntakeWithModel(input, { timeoutMs: modelMs });
    return { result, source: 'model' };
  } catch (err) {
    if (!(err instanceof GatewayError)) {
      log('error', 'route_failure', { agent: 'scout', step: 'routing', errorName: errorName(err) });
    }
    return { result: fallback(input, err instanceof GatewayError ? err.code : 'model_call_failed'), source: 'fallback' };
  }
}

export const GET = handler('scout-poll', async (request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return Response.json({ error: 'cron_not_configured' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!salesforceConfig()) return Response.json({ error: 'salesforce_not_configured' }, { status: 503 });

  const deadline = Date.now() + DEADLINE_MS;
  const listed = await listUnroutedLeads(MAX_LEADS_PER_RUN);
  if (!listed.ok) return Response.json({ error: 'salesforce_unavailable' }, { status: 502 });

  const counts = { found: listed.value.leads.length, skipped: listed.value.skipped, routed: 0, byModel: 0, byFallback: 0, failed: 0, deferred: 0 };
  for (const lead of listed.value.leads) {
    const msLeft = deadline - Date.now();
    if (msLeft < MIN_LEAD_MS) {
      counts.deferred += 1;
      continue;
    }
    const { result, source } = await routeLead(lead, msLeft);
    const written = await writeScoutRouting(lead.leadId, {
      route: result.bucket,
      confidence: result.confidence,
      tier: result.hitlTier,
      routedAt: new Date(),
      rationale: routingRationale(result),
    });
    if (!written.ok) {
      counts.failed += 1;
      continue;
    }
    counts.routed += 1;
    if (source === 'model') counts.byModel += 1;
    else counts.byFallback += 1;
  }

  // 502 only when Leads were found and none could be written: a partly done run is a 200
  // whose counts say what is left for the next one.
  const status = counts.found > 0 && counts.routed === 0 && counts.failed > 0 ? 502 : 200;
  return Response.json({ ok: status === 200, ...counts }, { status });
});
