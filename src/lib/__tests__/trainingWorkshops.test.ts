import { describe, expect, it } from 'vitest';
import { openSection } from '../training';
import { TRAINING_WEEKS } from '../trainingContent';
import { EXERCISES, WORKSHOPS, meetingMonday, openLessons, sessionMinutes, workshopExercises } from '../trainingWorkshops';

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
  it('searches the planned week, or the next one once it has passed', () => {
    expect(meetingMonday(1, new Date('2027-02-01T12:00:00Z'))).toBe('2027-02-15');
    expect(meetingMonday(1, new Date('2027-02-24T12:00:00Z'))).toBe('2027-03-01');
  });
});

describe('team exercises', () => {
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
