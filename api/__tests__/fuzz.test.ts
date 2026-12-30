import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { admitSignIn, volunteersEnabled, type LoginIntent } from '../../src/lib/loginIntent';
import { assignmentFrom, certificateEffort, certificateFileName, certificateName, formatCountdown } from '../../src/lib/mission';
import { inviteUrl, isInviteCode, teamError } from '../../src/lib/volunteerInvite';
import { QUESTIONS, WEB_TO_LEAD, profileError, webToLeadEntries, type Answers } from '../../src/lib/volunteerProfile';
import { SPRINT_HOURS, SPRINT_STAGES, sprintState } from '../../src/lib/volunteerSprint';

// Seeded fuzzing: random and hostile input against the pure rules and the public intake route.
// A failure prints the seed; rerun with FUZZ_SEED=<n>, or raise FUZZ_RUNS for a longer hunt.
const SEED = Number(process.env.FUZZ_SEED ?? 108);
const RUNS = Number(process.env.FUZZ_RUNS ?? 500);

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'fuzz@example.org' } }, error: null }) },
  }),
}));

import { POST } from '../volunteer-lead';

let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

const HOSTILE = [
  '', ' ', 'a', '0', '__proto__', 'constructor', 'toString', '<script>alert(1)</script>', "' OR 1=1 --", '../../etc/passwd',
  'a&oid=attacker', 'x\r\nBcc: someone@example.org', '\u0000', '\u202e', '💥'.repeat(50), 'a'.repeat(41), 'b'.repeat(2001),
  'https://linkedin.com/in/x', 'https://evil.example/?u=linkedin.com/', 'DevOps', 'Student', 'Other',
];
const junk = (depth = 0): unknown =>
  pick([
    () => pick(HOSTILE),
    () => pick(HOSTILE) + pick(HOSTILE),
    () => Math.floor((random() - 0.5) * 1e12),
    () => random() < 0.5,
    () => null,
    () => (depth > 2 ? [] : Array.from({ length: Math.floor(random() * 4) }, () => junk(depth + 1))),
    () => (depth > 2 ? {} : { [pick(HOSTILE)]: junk(depth + 1) }),
  ])();

/** A valid form with some answers swapped for junk, so inputs get past the first checks. */
function mutatedAnswers(): Record<string, unknown> {
  const answers: Record<string, unknown> = { conduct: true, contactConsent: true };
  for (const q of QUESTIONS) {
    if (q.options) answers[q.id] = q.type === 'checkbox' ? [pick(q.options)] : pick(q.options);
    else answers[q.id] = q.id === 'linkedin' ? 'linkedin.com/in/fuzz' : 'Fuzz Person';
  }
  const keys = [...Object.keys(answers), 'oid', 'email', 'retURL', 'newsletter', 'note'];
  for (let n = Math.floor(random() * 4); n > 0; n--) answers[pick(keys)] = junk();
  return answers;
}

describe(`fuzz (seed ${SEED})`, () => {
  type Send = (url: string, init: { body: URLSearchParams }) => Promise<Response>;
  const send = vi.fn<Send>(async () => new Response('', { status: 200 }));
  beforeAll(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
    vi.stubGlobal('fetch', send);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('volunteer-lead never errors and never lets input rewrite the lead', async () => {
    let accepted = 0;
    for (let i = 0; i < RUNS; i++) {
      const body =
        random() < 0.15
          ? junk()
          : { answers: mutatedAnswers(), captcha: random() < 0.9 ? { response: 'r', timestamp: 1 } : junk() };
      const raw = random() < 0.05 ? pick(HOSTILE) : JSON.stringify(body);
      send.mockClear();
      const reply = await POST(
        new Request('http://x/api/volunteer-lead', { method: 'POST', headers: { authorization: 'Bearer a.b.c' }, body: raw }),
      );
      expect([200, 400], raw).toContain(reply.status);
      if (reply.status !== 200) {
        expect(send).not.toHaveBeenCalled();
        continue;
      }
      accepted++;
      const sent = send.mock.calls[0][1].body;
      expect(sent.getAll('oid'), raw).toEqual([WEB_TO_LEAD.orgId]);
      expect(sent.getAll('email'), raw).toEqual(['fuzz@example.org']);
      expect(sent.getAll('lead_source'), raw).toEqual(['Volunteer']);
      expect(sent.getAll('retURL'), raw).toHaveLength(1);
    }
    // Guards the fuzzer itself: if nothing gets through, the checks above prove nothing.
    expect(accepted).toBeGreaterThan(RUNS / 20);
  });

  it('pure rules hold for any input', () => {
    for (let i = 0; i < RUNS; i++) {
      // Only the value types the route's schema lets through reach these rules.
      const answers = Object.fromEntries(
        Object.entries(mutatedAnswers()).filter(
          ([, v]) => typeof v === 'string' || typeof v === 'boolean' || (Array.isArray(v) && v.every((x) => typeof x === 'string')),
        ),
      ) as Answers;
      if (profileError(answers) === null) {
        expect(() => webToLeadEntries(answers, 'fuzz@example.org', { response: 'r', timestamp: 1 })).not.toThrow();
      }

      const value = junk();
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      if (isInviteCode(text)) expect(inviteUrl('https://x.test', text)).toBe(`https://x.test/join/${text}`);
      expect(teamError({ code: text, message: text }).message.length).toBeGreaterThan(0);
      expect(volunteersEnabled('false', text)).toBe(false);

      const intent = pick<LoginIntent | null>(['nonprofit', 'diplomat', 'volunteer', null]);
      const email = pick([text, `${text}@datadiplomats.org.evil.example`, null]);
      if (intent === 'diplomat') expect(admitSignIn(intent, null, email).allowed, String(email)).toBe(false);

      const start = new Date(pick([NaN, 0, (random() - 0.5) * 1e15, Date.now()]));
      const now = new Date(pick([NaN, 0, (random() - 0.5) * 1e15, Date.now()]));
      const sprint = sprintState(start, now);
      expect(sprint.msLeft).toBeGreaterThanOrEqual(0);
      expect(sprint.msLeft).toBeLessThanOrEqual(SPRINT_HOURS * 3_600_000);
      if (sprint.status === 'running') expect(SPRINT_STAGES[sprint.stageIndex!]).toBeDefined();
    }
  });

  it('certificate and assignment text stays printable for any input', () => {
    for (let i = 0; i < RUNS; i++) {
      const value = junk();
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      // Padding walks the 60-character cut across emoji and combined letters.
      const name = certificateName('a'.repeat(Math.floor(random() * 61)) + text);
      expect([...name].length).toBeLessThanOrEqual(60);
      expect(name, text).not.toMatch(/\p{Surrogate}|[\p{Cc}\u202a-\u202e\u2066-\u2069]/u);
      expect(certificateFileName(text), text).toMatch(/^dssg-certificate-[\p{L}\p{M}\p{N}-]+\.png$/u);

      const effort = certificateEffort(text);
      expect(effort === '' || (effort.length >= 3 && effort.length <= 80), text).toBe(true);

      const form = { team: random() < 0.5 ? '00000000-0000-4000-8000-000000000000' : text, nonprofit: text, objective: String(pick(HOSTILE)), effort: String(pick(HOSTILE)) };
      const parsed = assignmentFrom(form);
      if (parsed.ok) expect(isInviteCode(parsed.args.p_invite_code)).toBe(true);
      else expect(parsed.ok === false && parsed.error.length).toBeGreaterThan(0);

      expect(formatCountdown(pick([NaN, Infinity, -1, random() * 2e8]))).toMatch(/^\d{2,}:\d\d:\d\d$/);
    }
  });
});
