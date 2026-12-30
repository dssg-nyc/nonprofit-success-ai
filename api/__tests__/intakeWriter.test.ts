import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The service-role writer (`_intakeWriter.ts`) with `@supabase/supabase-js` replaced. The
// client is cached per module, so each test re-imports a fresh copy after setting the env.
const sb = vi.hoisted(() => ({
  createClient: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({ createClient: sb.createClient }));

const load = async () => {
  vi.resetModules();
  return import('../_intakeWriter');
};

const INTAKE = { org_name: 'Bronx Literacy Fund' };
const KEY = 'writer-key-0001';

beforeEach(() => {
  sb.createClient.mockReset();
  sb.rpc.mockReset();
  sb.createClient.mockImplementation(() => ({ rpc: sb.rpc }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_URL', undefined);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('_intakeWriter', () => {
  it('is not configured without SUPABASE_SERVICE_ROLE_KEY: both calls answer the code, and no client is made', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    const w = await load();
    expect(w.INTAKE_WRITER_NOT_CONFIGURED).toBe('intake_writer_not_configured');
    expect(await w.fileScoutIntake(INTAKE, null, KEY)).toEqual({ ok: false, code: 'intake_writer_not_configured' });
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: false, code: 'intake_writer_not_configured' });
    expect(sb.createClient).not.toHaveBeenCalled();
    expect(sb.rpc).not.toHaveBeenCalled();
  });

  it('is not configured without a Supabase URL', async () => {
    vi.stubEnv('SUPABASE_URL', undefined);
    const w = await load();
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: false, code: 'intake_writer_not_configured' });
    expect(sb.createClient).not.toHaveBeenCalled();
  });

  it('falls back to VITE_SUPABASE_URL for the URL', async () => {
    vi.stubEnv('SUPABASE_URL', undefined);
    vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54399');
    sb.rpc.mockResolvedValue({ data: null, error: null });
    const w = await load();
    await w.findScoutIntakeByKey(KEY);
    expect(sb.createClient).toHaveBeenCalledWith('http://127.0.0.1:54399', 'service-key', expect.anything());
  });

  it('creates the client once, from the URL and the service key, with no session persistence', async () => {
    sb.rpc.mockResolvedValue({ data: null, error: null });
    const w = await load();
    await w.fileScoutIntake(INTAKE, null, KEY);
    await w.findScoutIntakeByKey(KEY);
    expect(sb.createClient).toHaveBeenCalledTimes(1);
    expect(sb.createClient).toHaveBeenCalledWith(
      'http://127.0.0.1:54321',
      'service-key',
      expect.objectContaining({ auth: expect.objectContaining({ persistSession: false, autoRefreshToken: false }) }),
    );
  });

  it('answers not configured when the client cannot be created', async () => {
    sb.createClient.mockImplementation(() => {
      throw new Error('bad url');
    });
    const w = await load();
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: false, code: 'intake_writer_not_configured' });
  });

  it('fileScoutIntake calls submit_scout_intake_keyed with the intake, the run and the key', async () => {
    const data = { intake_id: 'id-1', hitl_tier: 'L2', routing_source: 'ai', replayed: false };
    sb.rpc.mockResolvedValue({ data, error: null });
    const w = await load();
    expect(await w.fileScoutIntake(INTAKE, 'run-1', KEY)).toEqual({ ok: true, data });
    expect(sb.rpc).toHaveBeenCalledWith('submit_scout_intake_keyed', {
      p_intake: INTAKE,
      p_agent_run_id: 'run-1',
      p_idempotency_key: KEY,
    });
  });

  it('fileScoutIntake passes a null run for a fallback-routed intake', async () => {
    sb.rpc.mockResolvedValue({ data: {}, error: null });
    const w = await load();
    await w.fileScoutIntake(INTAKE, null, KEY);
    expect(sb.rpc).toHaveBeenCalledWith('submit_scout_intake_keyed', expect.objectContaining({ p_agent_run_id: null }));
  });

  it('an rpc error answers its code, or rpc_failed when it has none', async () => {
    sb.rpc.mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'check violated' } });
    const w = await load();
    expect(await w.fileScoutIntake(INTAKE, null, KEY)).toEqual({ ok: false, code: '23514' });
    sb.rpc.mockResolvedValueOnce({ data: null, error: { message: 'no code' } });
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: false, code: 'rpc_failed' });
  });

  it('an rpc that throws answers intake_writer_threw, and logs the class name only', async () => {
    sb.rpc.mockRejectedValue(new TypeError('connection refused for sam@example.test'));
    const w = await load();
    expect(await w.fileScoutIntake(INTAKE, null, KEY)).toEqual({ ok: false, code: 'intake_writer_threw' });
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: false, code: 'intake_writer_threw' });
    const lines = (console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => String(c[0]));
    expect(lines.some((l) => l.includes('intake_writer_threw') && l.includes('TypeError'))).toBe(true);
    expect(lines.join('')).not.toContain('sam@example.test');
  });

  it('findScoutIntakeByKey calls scout_intake_by_key with the key, and returns the row or null', async () => {
    const row = { intake_id: 'id-1' };
    sb.rpc.mockResolvedValueOnce({ data: row, error: null });
    const w = await load();
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: true, data: row });
    expect(sb.rpc).toHaveBeenCalledWith('scout_intake_by_key', { p_key: KEY });
    sb.rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await w.findScoutIntakeByKey(KEY)).toEqual({ ok: true, data: null });
  });
});
