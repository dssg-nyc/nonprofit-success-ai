import { describe, expect, it } from 'vitest';
import { openSection } from '../training';
import { sampleTraining } from '../trainingSample';
import { focusWeek } from '../trainingState';
import { TRAINING_WEEKS } from '../trainingContent';
import { EXERCISES, WORKSHOPS, meetingMonday, openLessons, sessionMinutes, weekLabel, workshopExercises } from '../trainingWorkshops';

describe('three workshops over four lessons', () => {
  it('covers every lesson once, on three Sundays with the squad week after each', () => {
    expect(WORKSHOPS.flatMap((w) => w.lessons)).toEqual(TRAINING_WEEKS.map((_, i) => i + 1));
    for (const w of WORKSHOPS) expect(new Date(`${w.monday}T00:00:00Z`).getUTCDay()).toBe(1);
  });
  it('runs 60 minutes, then 90', () => {
    expect([1, 2, 3, 4].map(sessionMinutes)).toEqual([60, 90, 90, 90]);
  });
  it('records only the lessons staff have opened', () => {
    expect(openLessons(2, 3)).toEqual([2, 3]);
    expect(openLessons(2, 2)).toEqual([2]);
  });
  it('keeps the planned week until its Saturday is over, by the local calendar', () => {
    expect(meetingMonday(1, new Date(2027, 1, 1, 12))).toBe('2027-02-15');
    expect(meetingMonday(1, new Date(2027, 1, 20, 23, 59))).toBe('2027-02-15');
  });
  it('then searches the week the Fellow is in, or the coming one on a Sunday', () => {
    expect(meetingMonday(1, new Date(2027, 1, 21, 9))).toBe('2027-02-22');
    expect(meetingMonday(1, new Date(2027, 1, 24, 9))).toBe('2027-02-22');
  });
  it('names a week, across a month end too', () => {
    expect(weekLabel('2027-02-15')).toBe('Feb 15 to 20');
    expect(weekLabel('2027-03-29')).toBe('Mar 29 to Apr 3');
  });
  it('starts on the first unfinished lesson of the open workshop', () => {
    for (const role of ['fellow', 'associate'] as const) {
      const sample = sampleTraining(role);
      const state = { ...sample, cohort: { ...sample.cohort, open_week: 3 } };
      expect(focusWeek(state)).toBe(2);
    }
  });
});

describe('team exercises', () => {
  it('never passes off our own exercise as a worksheet', () => {
    const rounds = EXERCISES.find((x) => x.id === 'w2-excoach')!;
    expect(rounds.from).not.toMatch(/worksheet/i);
    for (const x of EXERCISES.filter((e) => e.steps.join(' ').includes('90 seconds'))) expect(x.ours).toMatch(/90-second/);
  });
  it('has tick ids the database accepts, filed under their own lesson', () => {
    for (const x of EXERCISES) {
      expect(x.id).toMatch(/^w[1-4]-[a-z]{2,12}$/);
      expect(x.id.startsWith(`w${x.lesson}-`)).toBe(true);
    }
    expect(WORKSHOPS.map((w) => workshopExercises(w).length)).toEqual([2, 3, 2]);
  });
  it('gives the Sunday class to Fellows only, and the exercises to both', () => {
    expect(openSection('fellow', 'class')).toBe('class');
    expect(openSection('associate', 'class')).toBeNull();
    expect(openSection('fellow', 'exercises')).toBe('exercises');
    expect(openSection('associate', 'exercises')).toBe('exercises');
  });
});
