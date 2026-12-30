import { errorName, log } from '../src/observability/log.js';
import type { UserClient } from './_auth.js';

/**
 * One request per idempotency key at a time (0019 `claim_idempotency_key`).
 *
 * The draft RPCs refuse a second write under one key, but a route calls the model before
 * its RPC, so two concurrent requests on one key used to pay for two model calls and the
 * loser answered with a draft that was never saved. Here the key is claimed first:
 *
 *   - the winner runs, and its 200 is rebuilt from the stored row (`replay`), so every
 *     request under the key answers with the same body;
 *   - a loser polls `replay` until the winner's row appears. If the winner fails and
 *     releases the key, the loser takes it over and runs. If neither happens before
 *     `waitMs`, it answers 409 `draft_in_progress` with `Retry-After`.
 *
 * The claim is an optimisation over the RPC's own key check, not a replacement for it: if
 * the claim cannot be made (the function is missing, the database hiccups) the request
 * runs unclaimed, exactly as it did before 0019, and the RPC still stores one draft.
 */

type Replay = () => Promise<Response | null>;

export interface ClaimOptions {
  /** How long a loser waits for the winner's row. Under the routes' 30 s `maxDuration`. */
  waitMs?: number;
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_WAIT_MS = 20_000;
const DEFAULT_POLL_MS = 400;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Claim = 'won' | 'lost' | 'unclaimed';

async function claim(client: UserClient, key: string): Promise<Claim> {
  try {
    const { data, error } = await client.rpc('claim_idempotency_key', { p_key: key });
    if (error) {
      log('warn', 'route_failure', { step: 'idempotency_claim', code: error.code ?? 'rpc_failed' });
      return 'unclaimed';
    }
    if (data === true) return 'won';
    if (data === false) return 'lost';
    return 'unclaimed';
  } catch (err) {
    log('warn', 'route_failure', { step: 'idempotency_claim', code: 'claim_threw', errorName: errorName(err) });
    return 'unclaimed';
  }
}

async function release(client: UserClient, key: string): Promise<void> {
  try {
    const { error } = await client.rpc('release_idempotency_key', { p_key: key });
    if (error) log('warn', 'route_failure', { step: 'idempotency_release', code: error.code ?? 'rpc_failed' });
  } catch (err) {
    log('warn', 'route_failure', { step: 'idempotency_release', code: 'release_threw', errorName: errorName(err) });
  }
}

function inProgress(): Response {
  return Response.json({ error: 'draft_in_progress' }, { status: 409, headers: { 'Retry-After': '5' } });
}

/**
 * Run `run` under a claim on `key`. `replay` reads the stored result for the key: a
 * Response when there is one (or when reading it failed), null when the key is new.
 * The caller has already tried `replay` once; this is only reached for a key with no row.
 */
export async function withIdempotencyClaim(
  client: UserClient,
  key: string,
  replay: Replay,
  run: () => Promise<Response>,
  options: ClaimOptions = {},
): Promise<Response> {
  const waitMs = options.waitMs ?? DEFAULT_WAIT_MS;
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const sleep = options.sleep ?? defaultSleep;

  let state = await claim(client, key);
  for (let waited = 0; state === 'lost'; waited += pollMs) {
    if (waited >= waitMs) return inProgress();
    await sleep(pollMs);
    const stored = await replay();
    if (stored) return stored;
    // No row yet: the winner is still working, or failed and released the key.
    state = await claim(client, key);
  }

  if (state === 'unclaimed') return run();

  try {
    // Between this request's first `replay` and its claim, an earlier holder may have
    // saved and released. Its row is the answer; running again would pay for a second
    // model call the RPC then discards.
    const already = await replay();
    if (already) return already;

    const response = await run();
    if (response.status !== 200) return response;
    // The stored row, not the local draft: what a waiting or retried request will read.
    // A 200 that saved nothing (no row to replay) is returned as it was built.
    const stored = await replay();
    return stored?.status === 200 ? stored : response;
  } finally {
    await release(client, key);
  }
}
