import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UserClient } from '../_auth.js';
import { budgetFailOpen, checkModelBudget, modelCallsPerHour } from '../_budget.js';

type RpcResult = { data: unknown; error: { code?: string; message?: string } | null };

const clientFor = (result: RpcResult | Error) => {
  const rpc = vi.fn(async (...args: [string, unknown]) => {
    void args;
    if (result instanceof Error) throw result;
    return result;
  });
  return { client: { rpc } as unknown as UserClient, rpc };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const quiet = () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
};

describe('modelCallsPerHour', () => {
  it('defaults to 20 and honours a valid MODEL_CALLS_PER_HOUR', () => {
    vi.stubEnv('MODEL_CALLS_PER_HOUR', '');
    expect(modelCallsPerHour()).toBe(20);
    vi.stubEnv('MODEL_CALLS_PER_HOUR', '7');
    expect(modelCallsPerHour()).toBe(7);
  });

  it.each(['0', '-3', '1.5', 'abc', '1001'])('falls back to 20 for %s', (raw) => {
    vi.stubEnv('MODEL_CALLS_PER_HOUR', raw);
    expect(modelCallsPerHour()).toBe(20);
  });
});

describe('budgetFailOpen', () => {
  it('is on only for MODEL_BUDGET_FAIL_OPEN=1 outside production', () => {
    vi.stubEnv('MODEL_BUDGET_FAIL_OPEN', '');
    expect(budgetFailOpen()).toBe(false);
    vi.stubEnv('MODEL_BUDGET_FAIL_OPEN', '1');
    vi.stubEnv('VERCEL_ENV', '');
    expect(budgetFailOpen()).toBe(true);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(budgetFailOpen()).toBe(true);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(budgetFailOpen()).toBe(false);
  });
});

describe('checkModelBudget', () => {
  it('passes the deployment limit and returns what is remaining', async () => {
    vi.stubEnv('MODEL_CALLS_PER_HOUR', '7');
    const { client, rpc } = clientFor({ data: 6, error: null });
    expect(await checkModelBudget(client)).toEqual({ ok: true, remaining: 6 });
    expect(rpc).toHaveBeenCalledWith('check_model_budget', { p_limit: 7 });
  });

  it('a non-numeric success answer is ok with remaining null', async () => {
    const { client } = clientFor({ data: null, error: null });
    expect(await checkModelBudget(client)).toEqual({ ok: true, remaining: null });
  });

  it('53400 hourly: 429, limit user, Retry-After within the hour', async () => {
    const { client } = clientFor({ data: null, error: { code: '53400', message: 'hourly model-call budget exceeded' } });
    const result = await checkModelBudget(client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(429);
    expect(result.limit).toBe('user');
    expect(result.response.status).toBe(429);
    expect(await result.response.json()).toEqual({ error: 'model_budget_exceeded' });
    const retry = Number(result.response.headers.get('Retry-After'));
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(3600);
  });

  it('53400 global daily: 429, limit global, Retry-After runs to the UTC day end', async () => {
    quiet();
    const { client } = clientFor({ data: null, error: { code: '53400', message: 'global daily model-call budget exceeded' } });
    const result = await checkModelBudget(client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(429);
    expect(result.limit).toBe('global');
    const retry = Number(result.response.headers.get('Retry-After'));
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(86_400);
  });

  it('global Retry-After is the seconds to the next UTC midnight', async () => {
    quiet();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T23:00:00Z'));
    try {
      const { client } = clientFor({ data: null, error: { code: '53400', message: 'global daily budget' } });
      const result = await checkModelBudget(client);
      if (result.ok) throw new Error('expected a refusal');
      expect(result.response.headers.get('Retry-After')).toBe('3600');
    } finally {
      vi.useRealTimers();
    }
  });

  it('42501: 401 unauthorized with WWW-Authenticate', async () => {
    quiet();
    const { client } = clientFor({ data: null, error: { code: '42501' } });
    const result = await checkModelBudget(client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(401);
    expect(result.response.status).toBe(401);
    expect(await result.response.json()).toEqual({ error: 'unauthorized' });
    expect(result.response.headers.get('WWW-Authenticate')).toBe('Bearer');
  });

  it.each([
    ['42883 (function missing)', { code: '42883' }],
    ['a generic error', { message: 'connection reset' }],
  ])('%s fails closed: 503 budget_unavailable, Retry-After 60', async (_name, error) => {
    quiet();
    const { client } = clientFor({ data: null, error });
    const result = await checkModelBudget(client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(503);
    expect(result.response.status).toBe(503);
    expect(await result.response.json()).toEqual({ error: 'budget_unavailable' });
    expect(result.response.headers.get('Retry-After')).toBe('60');
  });

  it('a thrown RPC fails closed too', async () => {
    quiet();
    const { client } = clientFor(new Error('fetch failed'));
    const result = await checkModelBudget(client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(503);
    expect(await result.response.json()).toEqual({ error: 'budget_unavailable' });
  });

  it('MODEL_BUDGET_FAIL_OPEN=1 outside production lets an errored or thrown check through', async () => {
    quiet();
    vi.stubEnv('MODEL_BUDGET_FAIL_OPEN', '1');
    vi.stubEnv('VERCEL_ENV', '');
    expect(await checkModelBudget(clientFor({ data: null, error: { code: '42883' } }).client)).toEqual({
      ok: true,
      remaining: null,
    });
    expect(await checkModelBudget(clientFor(new Error('down')).client)).toEqual({ ok: true, remaining: null });
  });

  it('MODEL_BUDGET_FAIL_OPEN=1 does not override a real limit or a 401', async () => {
    quiet();
    vi.stubEnv('MODEL_BUDGET_FAIL_OPEN', '1');
    vi.stubEnv('VERCEL_ENV', '');
    const limited = await checkModelBudget(clientFor({ data: null, error: { code: '53400' } }).client);
    expect(limited.ok).toBe(false);
    const anon = await checkModelBudget(clientFor({ data: null, error: { code: '42501' } }).client);
    expect(anon.ok).toBe(false);
  });

  it('MODEL_BUDGET_FAIL_OPEN=1 is ignored in production: still 503', async () => {
    quiet();
    vi.stubEnv('MODEL_BUDGET_FAIL_OPEN', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    const result = await checkModelBudget(clientFor({ data: null, error: { code: '42883' } }).client);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.status).toBe(503);
  });
});
