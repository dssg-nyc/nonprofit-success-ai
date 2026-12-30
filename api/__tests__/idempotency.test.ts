import { describe, expect, it, vi } from 'vitest';
import type { UserClient } from '../_auth.js';
import { withIdempotencyClaim } from '../_idempotency.js';

type RpcResult = { data: unknown; error: { code?: string } | null };

const KEY = 'idem-key-0001';
const ok = (body: string, status = 200) => () => Promise.resolve(new Response(body, { status }));

/** A fake client whose `claim_idempotency_key` answers from a script, one entry per call. */
function fake(claims: Array<RpcResult | 'throw'>) {
  const calls: Array<{ fn: string; args: unknown }> = [];
  let i = 0;
  const rpc = vi.fn(async (fn: string, args: unknown) => {
    calls.push({ fn, args });
    if (fn === 'claim_idempotency_key') {
      const next = claims[Math.min(i++, claims.length - 1)];
      if (next === 'throw') throw new Error('network');
      return next;
    }
    return { data: null, error: null } as RpcResult;
  });
  return { client: { rpc } as unknown as UserClient, calls, count: (fn: string) => calls.filter((c) => c.fn === fn).length };
}

const won: RpcResult = { data: true, error: null };
const lost: RpcResult = { data: false, error: null };
const sleep = vi.fn(async () => {});

describe('withIdempotencyClaim — winner', () => {
  it('runs once and returns the stored response when replay finds a 200; releases the key', async () => {
    const { client, calls, count } = fake([won]);
    const replay = vi.fn<() => Promise<Response | null>>().mockResolvedValueOnce(null).mockResolvedValueOnce(new Response('stored'));
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, replay, run, { sleep });
    expect(await res.text()).toBe('stored');
    expect(run).toHaveBeenCalledTimes(1);
    expect(replay).toHaveBeenCalledTimes(2);
    expect(calls[0]).toEqual({ fn: 'claim_idempotency_key', args: { p_key: KEY } });
    expect(calls.at(-1)).toEqual({ fn: 'release_idempotency_key', args: { p_key: KEY } });
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('returns its own response when replay stays null (a 200 that saved nothing)', async () => {
    const { client, count } = fake([won]);
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, async () => null, run, { sleep });
    expect(await res.text()).toBe('own');
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('returns its own response when the stored-row replay is not a 200', async () => {
    const { client } = fake([won]);
    const replay = vi.fn<() => Promise<Response | null>>().mockResolvedValueOnce(null).mockResolvedValueOnce(new Response('x', { status: 409 }));
    const res = await withIdempotencyClaim(client, KEY, replay, ok('own'), { sleep });
    expect(await res.text()).toBe('own');
  });

  it('returns a non-200 outcome as is, without a second replay, and still releases', async () => {
    const { client, count } = fake([won]);
    const replay = vi.fn<() => Promise<Response | null>>().mockResolvedValue(null);
    const res = await withIdempotencyClaim(client, KEY, replay, ok('too many', 429), { sleep });
    expect(res.status).toBe(429);
    expect(replay).toHaveBeenCalledTimes(1);
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('a row that appeared between the first replay and the claim is the answer: run is never called', async () => {
    const { client, count } = fake([won]);
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, async () => new Response('saved'), run, { sleep });
    expect(await res.text()).toBe('saved');
    expect(run).not.toHaveBeenCalled();
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('releases the key when run throws, and the error propagates', async () => {
    const { client, count } = fake([won]);
    const run = vi.fn(async () => {
      throw new Error('boom');
    });
    await expect(withIdempotencyClaim(client, KEY, async () => null, run, { sleep })).rejects.toThrow('boom');
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('a failing release does not change the answer', async () => {
    const { client } = fake([won]);
    (client.rpc as unknown as ReturnType<typeof vi.fn>).mockImplementation(async (fn: string) => {
      if (fn === 'release_idempotency_key') throw new Error('gone');
      return won;
    });
    const res = await withIdempotencyClaim(client, KEY, async () => null, ok('own'), { sleep });
    expect(await res.text()).toBe('own');
  });
});

describe('withIdempotencyClaim — loser', () => {
  it('polls, finds the winner row, and never runs or releases', async () => {
    const { client, count } = fake([lost]);
    const replay = vi.fn<() => Promise<Response | null>>().mockResolvedValueOnce(null).mockResolvedValueOnce(new Response('stored'));
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, replay, run, { sleep, pollMs: 10, waitMs: 1000 });
    expect(await res.text()).toBe('stored');
    expect(run).not.toHaveBeenCalled();
    expect(sleep).toHaveBeenCalledWith(10);
    expect(count('release_idempotency_key')).toBe(0);
  });

  it('takes over and runs when the winner releases without saving', async () => {
    const { client, count } = fake([lost, lost, won]);
    const run = vi.fn(ok('own'));
    const replay = vi.fn(async () => null);
    const res = await withIdempotencyClaim(client, KEY, replay, run, { sleep, pollMs: 10, waitMs: 1000 });
    expect(await res.text()).toBe('own');
    expect(run).toHaveBeenCalledTimes(1);
    expect(count('claim_idempotency_key')).toBe(3);
    expect(count('release_idempotency_key')).toBe(1);
  });

  it('409 draft_in_progress with Retry-After once waitMs is spent, without running', async () => {
    const { client, count } = fake([lost]);
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, async () => null, run, { sleep, pollMs: 100, waitMs: 300 });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'draft_in_progress' });
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(run).not.toHaveBeenCalled();
    expect(count('release_idempotency_key')).toBe(0);
  });
});

describe('withIdempotencyClaim — unclaimed', () => {
  it.each([
    ['an RPC error', { data: null, error: { code: '42883' } } as RpcResult],
    ['a thrown claim', 'throw' as const],
    ['a non-boolean answer', { data: null, error: null } as RpcResult],
  ])('%s: run is called once and the key is not released', async (_name, claim) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const { client, count } = fake([claim]);
    const replay = vi.fn(async () => null);
    const run = vi.fn(ok('own'));
    const res = await withIdempotencyClaim(client, KEY, replay, run, { sleep });
    expect(await res.text()).toBe('own');
    expect(run).toHaveBeenCalledTimes(1);
    expect(replay).not.toHaveBeenCalled();
    expect(count('release_idempotency_key')).toBe(0);
    vi.restoreAllMocks();
  });
});
