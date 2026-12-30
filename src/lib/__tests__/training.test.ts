import { describe, expect, it, vi } from 'vitest';
import { PRODUCTION_HOST, TEST_HOST } from '../loginIntent';
import { openSection, trainingPath, trainingSections, trainingStops, weekFromSearch } from '../training';
import { SESSION_PARTS, TRAINING_WEEKS } from '../trainingContent';
import { trainingEnabled, trainingPreviewRole, trainingRoleAfter, type TrainingRole } from '../trainingGate';

const ids = (role: TrainingRole) => trainingSections(role).flatMap((g) => g.items).map((s) => s.id);

describe('training sections', () => {
  it('keeps the squad tools away from an Associate, by link as well as by menu', () => {
    for (const tool of ['teach', 'checkins', 'tasks', 'squad'] as const) {
      expect(ids('fellow')).toContain(tool);
      expect(ids('associate')).not.toContain(tool);
      expect(openSection('associate', tool)).toBeNull();
    }
  });
  it('gives both roles Get help, where the consent notice can be read again', () => {
    for (const role of ['fellow', 'associate'] as const) expect(openSection(role, 'help')).toBe('help');
  });
  it('opens home without a slug and refuses an unknown one', () => {
    expect(openSection('fellow', undefined)).toBe('home');
    expect(openSection('fellow', 'nope')).toBeNull();
  });
});

describe('training links', () => {
  it('keeps the preview role, and the week unless a new one is given', () => {
    expect(trainingPath('quiz', '?preview=fellow&week=3')).toBe('/training/quiz?preview=fellow&week=3');
    expect(trainingPath('home', '?week=3', 1)).toBe('/training?week=1');
    expect(trainingPath('home', '')).toBe('/training');
  });
  it('falls back to the open week for a week that does not exist', () => {
    for (const bad of ['', '?week=0', '?week=5', '?week=x', '?week=1.5']) expect(weekFromSearch(bad, 2)).toBe(2);
  });
});

describe('training content', () => {
  it('clears a past week only once it is finished', () => {
    const status = (...finished: number[]) => trainingStops(3, '', new Set(finished)).map((s) => s.status);
    expect(status(1, 2)).toEqual(['completed', 'completed', 'current', 'upcoming']);
    expect(status(2)).toEqual(['upcoming', 'completed', 'current', 'upcoming']);
    expect(status(3)).toEqual(['upcoming', 'upcoming', 'current', 'upcoming']);
  });
  it('runs a sixty-minute session', () => {
    expect(SESSION_PARTS.reduce((sum, p) => sum + p.minutes, 0)).toBe(60);
  });
  it('has three questions a week with unique ids, and ships no answers', () => {
    const questions = TRAINING_WEEKS.flatMap((w) => w.quiz);
    expect(TRAINING_WEEKS.every((w) => w.quiz.length === 3)).toBe(true);
    expect(new Set(questions.map((q) => q.id)).size).toBe(12);
    for (const q of questions) expect(Object.keys(q).sort()).toEqual(['id', 'options', 'question']);
  });
});

describe('training role lookup', () => {
  const failed = { data: null, error: { code: '' } };
  it('keeps the known role when a repeat lookup fails, and forgets it for someone else', () => {
    expect(trainingRoleAfter(failed, 'fellow')).toBe('fellow');
    expect(trainingRoleAfter(failed, null)).toBe('unknown');
  });
  it('trusts an answer, and treats a missing migration as never enrolled', () => {
    expect(trainingRoleAfter({ data: 'ended', error: null }, 'fellow')).toBe('ended');
    expect(trainingRoleAfter({ data: null, error: null }, 'fellow')).toBeNull();
    expect(trainingRoleAfter({ data: null, error: { code: 'PGRST202' } }, 'fellow')).toBeNull();
  });
});

describe('training gates', () => {
  it('is off unless the flag is exactly true', () => {
    for (const off of [undefined, '', '1', 'false']) expect(trainingEnabled(off, 'localhost')).toBe(false);
    for (const host of ['portal.nyc-dssg.org', 'nonprofit-success-ai-chi.vercel.app']) {
      expect(trainingEnabled(undefined, host)).toBe(true);
      expect(trainingEnabled('false', host)).toBe(false);
    }
    expect(trainingEnabled('true')).toBe(true);
  });
  it('reads a known preview role only where previews are allowed', () => {
    expect(trainingPreviewRole('?preview=fellow', false)).toBeNull();
    expect(trainingPreviewRole('?preview=associate', true)).toBe('associate');
    expect(trainingPreviewRole('?preview=admin', true)).toBeNull();
  });
  it('offers the preview on the test site and never on the official portal', () => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal('location', { hostname: TEST_HOST });
    expect(trainingPreviewRole('?preview=fellow')).toBe('fellow');
    vi.stubGlobal('location', { hostname: PRODUCTION_HOST });
    expect(trainingPreviewRole('?preview=fellow')).toBeNull();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
