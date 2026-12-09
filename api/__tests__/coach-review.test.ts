import { beforeEach, describe, expect, it, vi } from 'vitest';

// Seams: auth, budget, key presence and the model call. The deterministic review is real.
const m = vi.hoisted(() => ({
  auth: { ok: true, userId: 'u1', isAnonymous: false, client: {} } as Record<string, unknown>,
  budget: { ok: true, remaining: 5 } as Record<string, unknown>,
  key: true,
  model: vi.fn(),
}));
vi.mock('../_auth.js', () => ({ authenticate: async () => m.auth }));
vi.mock('../_budget.js', () => ({ checkModelBudget: vi.fn(async () => m.budget) }));
vi.mock('../_env.js', () => ({ modelKeyConfigured: () => m.key }));
vi.mock('../../src/agents/coach/model.js', () => ({ reviewWithModel: m.model }));

const { POST } = await import('../coach-review');
const budgetMod = await import('../_budget.js');

const body = {
  lessonTitle: 'Need statement',
  checklist: ['Every statistic has a source.'],
  text: 'Our program served thirty students this year and most improved by at least one reading level by spring.',
};
const call = (b: unknown) =>
  POST(new Request('http://x/api/coach-review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }));

beforeEach(() => {
  process.env.COACH_AI_ENABLED = 'true';
  m.auth = { ok: true, userId: 'u1', isAnonymous: false, client: {} };
  m.budget = { ok: true, remaining: 5 };
  m.key = true;
  m.model.mockReset();
  vi.mocked(budgetMod.checkModelBudget).mockClear();
});

describe('POST /api/coach-review (#82)', () => {
  it('returns the model review', async () => {
    m.model.mockResolvedValue({
      review: { items: [{ check: body.checklist[0], status: 'looks_ok', note: 'Sourced.' }], warnings: [], hitlTier: 'L3' },
      runId: 'r',
      model: 'x',
    });
    const res = await call(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: 'model', items: [{ status: 'looks_ok' }] });
  });

  it('never sends personal data to the model or spends budget on it', async () => {
    const res = await call({ ...body, text: `${body.text} Email jo@example.org` });
    expect(await res.json()).toMatchObject({ source: 'fallback', warnings: ['personal_data'] });
    expect(m.model).not.toHaveBeenCalled();
    expect(budgetMod.checkModelBudget).not.toHaveBeenCalled();
  });

  it('falls back on a model failure and with no key', async () => {
    m.model.mockRejectedValue(new Error('boom'));
    expect(await (await call(body)).json()).toMatchObject({ source: 'fallback', items: [{ status: 'check_yourself' }] });
    m.key = false;
    m.model.mockClear();
    expect(await (await call(body)).json()).toMatchObject({ source: 'fallback' });
    expect(m.model).not.toHaveBeenCalled();
  });

  it('spends no tokens unless COACH_AI_ENABLED is "true"', async () => {
    for (const v of [undefined, '', 'false', '1']) {
      if (v === undefined) delete process.env.COACH_AI_ENABLED;
      else process.env.COACH_AI_ENABLED = v;
      expect(await (await call(body)).json()).toMatchObject({ source: 'fallback' });
    }
    expect(m.model).not.toHaveBeenCalled();
    expect(budgetMod.checkModelBudget).not.toHaveBeenCalled();
  });

  it('refuses anonymous sessions, bad input and an exhausted budget', async () => {
    m.auth = { ...m.auth, isAnonymous: true };
    expect((await call(body)).status).toBe(403);
    m.auth = { ...m.auth, isAnonymous: false };
    expect((await call({ ...body, checklist: [] })).status).toBe(400);
    m.budget = { ok: false, status: 429, response: new Response('{}', { status: 429 }) };
    expect((await call(body)).status).toBe(429);
  });
});
