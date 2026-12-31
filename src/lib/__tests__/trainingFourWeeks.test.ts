import { describe, expect, it } from 'vitest';
import { TRAINING_WEEKS } from '../trainingContent';
import {
  applyInMemory, badgeEarned, focusWeek, videoItem, weekSteps,
  type TrainingAction, type TrainingState, type WeekRecord,
} from '../trainingState';

/**
 * Four-week rehearsal (daily simulation, see the scheduled task). One Fellow and three
 * Associates walk the whole flow in order: learn on Sunday, confirm attendance, teach and
 * review within the week, then take the quiz. Every step goes through the same in-memory
 * rules the screens use (applyInMemory, weekSteps, focusWeek, badgeEarned).
 *
 * Not simulated here: the database writes behind these actions (migration 0017 RPCs), the
 * screens themselves, and staff confirming Sunday attendance (set directly, as staff would).
 * Each Associate's view of the Fellow's review is simulated by setting the record directly.
 */

const NOW = '2027-02-14T00:00:00Z';
const SQUAD_IDS = ['a1', 'a2', 'a3'];

const fresh = (week: number): WeekRecord => ({
  week, workshop: null, session: null, taught_at: null, done: [], work: null, quiz: { attempts: 0, best: null },
});
const weeksFresh = () => [1, 2, 3, 4].map(fresh);
const apply = (s: TrainingState, ...actions: TrainingAction[]) => actions.reduce((x, a) => applyInMemory(x, a, NOW), s);
const mapWeek = (s: TrainingState, week: number, fn: (r: WeekRecord) => WeekRecord): TrainingState => ({
  ...s, weeks: s.weeks.map((r) => (r.week === week ? fn(r) : r)),
});
const mapMember = (s: TrainingState, id: string, week: number, fn: (r: WeekRecord) => WeekRecord): TrainingState => ({
  ...s,
  squad: s.squad && {
    ...s.squad,
    members: s.squad.members?.map((m) => (m.id === id ? { ...m, weeks: m.weeks.map((r) => (r.week === week ? fn(r) : r)) } : m)) ?? null,
  },
});
const member = (s: TrainingState, id: string, week: number): WeekRecord =>
  s.squad!.members!.find((m) => m.id === id)!.weeks[week - 1];
const allDone = (s: TrainingState, week: number) => weekSteps(s, week).every((x) => x.done);
const lockedWhy = (s: TrainingState, week: number, id: string) => weekSteps(s, week).find((x) => x.id === id)!.locked;
const prepIds = (week: number) => TRAINING_WEEKS[week - 1].prep.map((q) => q.id);
const learnItems = (week: number): TrainingAction[] =>
  [...prepIds(week), videoItem(week)].map((item) => ({ type: 'item', item, done: true }));

function fellowStart(): TrainingState {
  return {
    role: 'fellow', number: 1, region: 'northeast', time_zone: 'America/New_York', windows: ['tue-eve'],
    cohort: { label: 'Rehearsal', open_week: 1, pass_mark: 10, quiz_attempts: 3 },
    weeks: weeksFresh(), completion: null, help_open: 0,
    squad: {
      number: 1, fellow_number: 1, size: SQUAD_IDS.length, ready: SQUAD_IDS.length, sessions: [],
      members: SQUAD_IDS.map((id, i) => ({ id, number: i + 2, joined: true, weeks: weeksFresh() })),
    },
  };
}

function associateStart(): TrainingState {
  return {
    ...fellowStart(), role: 'associate', number: 2, weeks: weeksFresh(),
    squad: { number: 1, fellow_number: 1, size: SQUAD_IDS.length, ready: SQUAD_IDS.length, sessions: [], members: null },
  };
}

describe('four-week rehearsal: Fellow and Associates', () => {
  it('locks the Fellow teach step until staff confirm Sunday, and the Associate quiz until session and work', () => {
    const f = fellowStart();
    const fNoSunday = mapWeek(f, 1, (r) => ({ ...r, workshop: null }));
    expect(lockedWhy(fNoSunday, 1, 'teach')).toMatch(/Sunday/);
    const fSunday = mapWeek(f, 1, (r) => ({ ...r, workshop: 'present' }));
    expect(lockedWhy(fSunday, 1, 'teach')).toBeNull();

    const a = associateStart();
    expect(lockedWhy(a, 1, 'quiz')).not.toBeNull();
  });

  it('runs weeks 1 to 4 in order for the Fellow, the Associates, and each Associate as the Fellow sees them', () => {
    let f = fellowStart();
    const associates = Object.fromEntries(SQUAD_IDS.map((id) => [id, associateStart()])) as Record<string, TrainingState>;
    const feedbackWeek1 = 'Make the last line something I can say yes to.';

    for (let week = 1; week <= 4; week += 1) {
      const body = `Week ${week} submission`;

      // Sunday: the Fellow learns the content in the portal and staff confirm attendance.
      f = apply(f, ...learnItems(week));
      f = mapWeek(f, week, (r) => ({ ...r, workshop: 'present' }));
      expect(lockedWhy(f, week, 'teach')).toBeNull();
      expect(allDone(f, week)).toBe(false);

      // Sunday: each Associate learns the same content and attends the squad session.
      for (const id of SQUAD_IDS) {
        const a = apply(associates[id], ...learnItems(week));
        associates[id] = mapWeek(a, week, (r) => ({ ...r, session: 'present' }));
        f = apply(f, { type: 'session', id, week, state: 'present' });
        f = mapMember(f, id, week, (r) => ({ ...r, done: [...prepIds(week), videoItem(week)] }));
      }

      // Days 1 to 6: Associates submit their homework.
      for (const id of SQUAD_IDS) {
        associates[id] = apply(associates[id], { type: 'work', week, body });
        f = mapMember(f, id, week, (r) => ({ ...r, work: { body, status: 'submitted', feedback: null, reviewed_at: null } }));
      }

      // Week 1 only: the Fellow asks one Associate to revise, and that Associate sends it again.
      if (week === 1) {
        f = apply(f, { type: 'review', id: 'a2', week, accept: false, feedback: feedbackWeek1 });
        associates.a2 = mapWeek(associates.a2, week, (r) => ({ ...r, work: { ...r.work!, status: 'revise', feedback: feedbackWeek1 } }));
        expect(member(f, 'a2', week).work?.status).toBe('revise');
        expect(weekSteps(associates.a2, week).find((x) => x.id === 'make')!.call).toMatch(/feedback/);

        associates.a2 = apply(associates.a2, { type: 'work', week, body: `${body} (revised)` });
        f = mapMember(f, 'a2', week, (r) => ({ ...r, work: { body: `${body} (revised)`, status: 'submitted', feedback: feedbackWeek1, reviewed_at: NOW } }));
      }

      // Days 1 to 6: the Fellow reviews, then teaches the squad.
      for (const id of SQUAD_IDS) {
        f = apply(f, { type: 'review', id, week, accept: true, feedback: '' });
        f = mapMember(f, id, week, (r) => ({ ...r, work: { ...r.work!, status: 'accepted', reviewed_at: NOW } }));
        associates[id] = mapWeek(associates[id], week, (r) => ({ ...r, work: { ...r.work!, status: 'accepted', reviewed_at: NOW } }));
      }
      f = apply(f, { type: 'teach', week, present: SQUAD_IDS });
      expect(member(f, 'a1', week).session).toBe('present');
      expect(f.weeks[week - 1].taught_at).toBe(NOW);

      // The Fellow's own work and quiz, after teaching. Staff review of the Fellow is set directly.
      f = apply(f, { type: 'work', week, body: `Fellow lesson plan, week ${week}` });
      f = mapWeek(f, week, (r) => ({ ...r, work: { ...r.work!, status: 'accepted', reviewed_at: NOW } }));
      expect(lockedWhy(f, week, 'quiz')).toBeNull();
      f = apply(f, { type: 'quiz', week, answers: {} });

      // Each Associate takes the quiz once both session and work are in.
      for (const id of SQUAD_IDS) {
        expect(lockedWhy(associates[id], week, 'quiz')).toBeNull();
        associates[id] = apply(associates[id], { type: 'quiz', week, answers: {} });
        f = mapMember(f, id, week, (r) => ({ ...r, quiz: { attempts: 1, best: null } }));
      }

      // The week is finished for everyone, and the Fellow's view of each Associate agrees.
      expect(allDone(f, week)).toBe(true);
      expect(badgeEarned(f, week)).toBe(true);
      for (const id of SQUAD_IDS) {
        expect(allDone(associates[id], week)).toBe(true);
        expect(badgeEarned(associates[id], week)).toBe(true);
        expect(member(f, id, week).done).toEqual(expect.arrayContaining(prepIds(week)));
      }

      if (week < 4) {
        f = { ...f, cohort: { ...f.cohort, open_week: week + 1 } };
        for (const id of SQUAD_IDS) associates[id] = { ...associates[id], cohort: { ...associates[id].cohort, open_week: week + 1 } };
        expect(focusWeek(f)).toBe(week + 1);
      }
    }

    expect([1, 2, 3, 4].every((week) => badgeEarned(f, week))).toBe(true);
    for (const id of SQUAD_IDS) {
      expect([1, 2, 3, 4].every((week) => badgeEarned(associates[id], week))).toBe(true);
    }
  });
});
