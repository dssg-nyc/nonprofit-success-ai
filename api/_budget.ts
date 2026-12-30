import { errorName, log } from '../src/observability/log.js';
import type { UserClient } from './_auth.js';

/**
 * The per-user model-call budget (0007 `check_model_budget`): one row per caller per
 * clock hour, incremented before every gateway call a handler makes on the caller's
 * behalf. Supabase Auth bounds how many sessions an IP can open; this bounds how many
 * paid calls one session can make, so a looped intake form or draft button cannot run
 * up the model bill.
 *
 * The limit is a deployment setting (`MODEL_CALLS_PER_HOUR`, default 20), passed to the
 * function so the policy lives in one place. A client calling the RPC directly can only
 * spend its own budget faster.
 *
 * Four outcomes. 53400 is a limit: the caller gets 429 with `Retry-After` (or, on the
 * public intake, the deterministic fallback). The function's message says which one — the
 * caller's hour, or the deployment's day (0018: a ceiling across all users, set in
 * `model_budget_settings`, which also caps what `p_limit` can ask for). 42501 is a caller
 * the database cannot identify — the token verified but `auth.uid()` is null — which is an
 * auth failure, not a budget one, so it is 401 like `_auth.ts` would give.
 *
 * Everything else FAILS CLOSED: 503 `budget_unavailable`, and no model call. A budget that
 * cannot be counted is not a budget, and the failures that land here (the function
 * missing, the database unreachable) are the ones an attacker would most like to be free.
 * A route with a deterministic fallback can still answer from it. The log level says which
 * kind it was: 42883 (function missing — migration not applied) is an `error` on every
 * call; a transient failure is a `warn`.
 *
 * `MODEL_BUDGET_FAIL_OPEN=1` restores the old behaviour for a local stack that has not
 * applied the migrations. It is ignored in production (`VERCEL_ENV=production`), and every
 * call it lets through is logged as `budget_fail_open`.
 */

const DEFAULT_LIMIT = 20;

export function modelCallsPerHour(): number {
  const raw = Number(process.env.MODEL_CALLS_PER_HOUR);
  return Number.isInteger(raw) && raw >= 1 && raw <= 1000 ? raw : DEFAULT_LIMIT;
}

export type BudgetResult =
  | { ok: true; remaining: number | null }
  /**
   * `status` lets a route tell the limit (429), an unidentified caller (401) and a budget
   * that could not be checked (503) apart.
   */
  | {
      ok: false;
      status: 401 | 429 | 503;
      /** On a 429, whose limit it was: the caller's hour or the deployment's day. */
      limit?: 'user' | 'global';
      response: Response;
    };

/** The function does not exist (0007 not applied) or is not callable: a deployment fault. */
const MISCONFIGURED = new Set(['42883', '42P01']);

/** The dev override: never in production, whatever the variable says. */
export function budgetFailOpen(): boolean {
  return process.env.MODEL_BUDGET_FAIL_OPEN === '1' && process.env.VERCEL_ENV !== 'production';
}

function unavailable(code: string): BudgetResult {
  if (budgetFailOpen()) {
    log('warn', 'route_failure', { step: 'budget', code: 'budget_fail_open', detail: code });
    return { ok: true, remaining: null };
  }
  return {
    ok: false,
    status: 503,
    response: Response.json({ error: 'budget_unavailable' }, { status: 503, headers: { 'Retry-After': '60' } }),
  };
}

/** Seconds until the window that refused the call rolls over: the UTC day, or the clock hour. */
function retryAfterSeconds(global: boolean, nowMs: number): number {
  const now = Math.floor(nowMs / 1000);
  const window = global ? 86_400 : 3600;
  return window - (now % window);
}

export async function checkModelBudget(client: UserClient): Promise<BudgetResult> {
  try {
    const { data, error } = await client.rpc('check_model_budget', { p_limit: modelCallsPerHour() });
    if (!error) return { ok: true, remaining: typeof data === 'number' ? data : null };
    if (error.code === '53400') {
      const global = /global/i.test(error.message ?? '');
      if (global) log('error', 'route_failure', { step: 'budget', code: 'global_budget_exceeded' });
      return {
        ok: false,
        status: 429,
        limit: global ? 'global' : 'user',
        response: Response.json(
          { error: 'model_budget_exceeded' },
          { status: 429, headers: { 'Retry-After': String(retryAfterSeconds(global, Date.now())) } },
        ),
      };
    }
    if (error.code === '42501') {
      log('warn', 'route_failure', { step: 'budget', code: '42501' });
      return {
        ok: false,
        status: 401,
        response: Response.json(
          { error: 'unauthorized' },
          { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
        ),
      };
    }
    const code = error.code ?? 'rpc_failed';
    log(MISCONFIGURED.has(code) ? 'error' : 'warn', 'route_failure', {
      step: 'budget',
      code,
      ...(MISCONFIGURED.has(code) ? { detail: 'check_model_budget missing: migrations not applied' } : {}),
    });
    return unavailable(code);
  } catch (err) {
    log('error', 'route_failure', { step: 'budget', code: 'budget_threw', errorName: errorName(err) });
    return unavailable('budget_threw');
  }
}
