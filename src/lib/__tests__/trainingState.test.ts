import { describe, expect, it } from 'vitest';
import { sampleTraining } from '../trainingSample';
import { applyInMemory, badgeEarned, focusWeek, newsSince, nextStep, trainingError, weekSteps, type TrainingAction, type TrainingState } from '../trainingState';
import { rememberTrainingInvite, tokenFromHash, trainingInviteUrl } from '../trainingInvite';

const NOW = '2027-01-01T00:00:00Z';
const run = (state: TrainingState, ...actions: TrainingAction[]) => actions.reduce((s, a) => applyInMemory(s, a, NOW), state);
const step = (s: TrainingState, id: string) => weekSteps(s, 1).find((x) => x.id === id)!;

describe('weekSteps', () => {
  it('locks teaching until Sunday is confirmed; pending is not enough', () => {
    const s = sampleTraining('fellow');
    expect(step(s, 'teach').locked).toBeNull();
    for (const workshop of [null, 'pending'] as const) {
      const waiting = { ...s, weeks: s.weeks.map((w) => ({ ...w, workshop })) };
      expect(step(waiting, 'teach').locked).toMatch(/Sunday/);
    }
    expect(step({ ...s, squad: null }, 'teach').locked).toMatch(/seat your squad/);
  });
  it('opens the Fellow quiz only after teaching', () => {
    const s = sampleTraining('fellow');
    expect(step(s, 'quiz').locked).not.toBeNull();
    expect(step(run(s, { type: 'teach', week: 1, present: ['s1'] }), 'quiz').locked).toBeNull();
  });
  it('needs both the session and the work before an Associate quiz', () => {
    const s = sampleTraining('associate');
    expect(step(s, 'quiz').locked).toBeNull();
    const change = (c: object) => ({ ...s, weeks: s.weeks.map((w) => ({ ...w, ...c })) });
    expect(step(change({ session: 'pending' }), 'quiz').locked).not.toBeNull();
    expect(step(change({ session: 'makeup' }), 'quiz').locked).toBeNull();
    expect(step(change({ work: null }), 'quiz').locked).not.toBeNull();
  });
});

describe('nextStep', () => {
  it('skips a locked step for one that can be done now', () => {
    const s = sampleTraining('fellow');
    const waiting = { ...s, squad: null };
    expect(nextStep(weekSteps(waiting, 1))?.id).toBe('make');
  });
  it('sends work back to the learner when feedback asks for changes', () => {
    const s = run(sampleTraining('associate'), ...['w1-ask', 'w1-care', 'w1-video'].map((item) => ({ type: 'item', item, done: true }) as const));
    expect(nextStep(weekSteps(s, 1))).toMatchObject({ id: 'make', call: 'Use your feedback and send it again' });
  });
});

describe('focusWeek', () => {
  const finish = (s: TrainingState, ...weeks: number[]) => ({
    ...s,
    weeks: s.weeks.map((w) => (weeks.includes(w.week)
      ? { ...w, session: 'present' as const, done: ['read', 'story', 'ask', 'care', 'questions', 'reason', 'agenda', 'video'].map((i) => `w${w.week}-${i}`), work: { body: 'x', status: 'accepted' as const, feedback: null, reviewed_at: null }, quiz: { attempts: 1, best: 3 } }
      : w)),
  });
  it('stays on the open week until it is done, then goes back for a week left behind', () => {
    const s = sampleTraining('associate');
    s.cohort.open_week = 2;
    expect(focusWeek(s)).toBe(2);
    expect(focusWeek(finish(s, 2))).toBe(1);
    expect(focusWeek(finish(s, 1, 2))).toBe(2);
  });
});

describe('badges', () => {
  it('needs accepted work, not only finished steps', () => {
    const s = run(sampleTraining('fellow'), { type: 'teach', week: 1, present: [] }, { type: 'work', week: 1, body: 'x' }, { type: 'quiz', week: 1, answers: {} });
    expect(weekSteps(s, 1).every((x) => x.done)).toBe(true);
    expect(badgeEarned(s, 1)).toBe(false);
    s.weeks[0].work!.status = 'accepted';
    expect(badgeEarned(s, 1)).toBe(true);
  });
});

describe('newsSince', () => {
  it('stays quiet on a first visit', () => expect(newsSince(sampleTraining('fellow'), null)).toEqual([]));
  it('reports a new week, new feedback and waiting work', () => {
    const associate = sampleTraining('associate');
    associate.cohort.open_week = 2;
    expect(newsSince(associate, { at: '2025-01-01T00:00:00Z', openWeek: 1 }).map((n) => n.section)).toEqual(['readings', 'submission']);
    expect(newsSince(associate, { at: NOW, openWeek: 2 })).toEqual([]);
    expect(newsSince(sampleTraining('fellow'), { at: NOW, openWeek: 1 })[0].text).toBe('2 people are waiting for your feedback');
  });
});

describe('sample actions', () => {
  it('records who came and leaves the rest pending', () => {
    const s = run(sampleTraining('fellow'), { type: 'teach', week: 1, present: ['s1'] });
    expect(s.squad!.members!.map((m) => m.weeks[0].session)).toEqual(['present', 'pending', 'pending', 'pending', 'pending', 'pending']);
    expect(s.squad!.members![0].weeks[1].session).toBeNull();
  });
  it('never invents a quiz score', () => {
    expect(run(sampleTraining('associate'), { type: 'quiz', week: 1, answers: {} }).weeks[0].quiz).toEqual({ attempts: 1, best: null });
  });
});

describe('invite links and errors', () => {
  it('keeps the secret after the # and rejects anything else', () => {
    const token = 'a'.repeat(64);
    expect(tokenFromHash(new URL(trainingInviteUrl('https://x.test', token)).hash)).toBe(token);
    for (const bad of ['', '#', '#abc', `#${'g'.repeat(64)}`]) expect(tokenFromHash(bad)).toBeNull();
    expect(() => rememberTrainingInvite(token)).not.toThrow();
  });
  it('explains a missing migration and a refusal in plain words', () => {
    expect(trainingError({ code: 'PGRST202' })).toMatch(/not switched on/);
    expect(trainingError({ message: 'invite_expired' })).toMatch(/expired/);
    expect(trainingError({ message: 'pg: secret detail' })).not.toMatch(/secret/);
  });
});
