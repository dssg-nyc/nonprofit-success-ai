// The three Sunday workshops (#132). Staff teach Fellows on a Sunday; each Fellow teaches the same
// material to their squad between Monday and Saturday of that week. The app keeps four lessons
// (the `week` in the database); workshop 2 carries lessons 2 and 3 in one 90-minute meeting.
// Dates are this cohort's, as staff set them.

import { SESSION_PARTS } from './trainingContent';

export interface Workshop {
  number: number;
  title: string;
  /** Lesson numbers (1 to 4) taught in this workshop. */
  lessons: readonly number[];
  sunday: string;
  /** Monday of the week the squad meets, as yyyy-mm-dd. */
  monday: string;
  squadWeek: string;
}

export const WORKSHOPS: readonly Workshop[] = [
  { number: 1, title: 'Public narrative', lessons: [1], sunday: 'Sunday, Feb 14', monday: '2027-02-15', squadWeek: 'Feb 15 to 20' },
  { number: 2, title: 'Relationships, coaching and teams', lessons: [2, 3], sunday: 'Sunday, Feb 21', monday: '2027-02-22', squadWeek: 'Feb 22 to 27' },
  { number: 3, title: 'Strategy and action', lessons: [4], sunday: 'Sunday, Feb 28', monday: '2027-03-01', squadWeek: 'Mar 1 to 6' },
];

export const workshopOf = (lesson: number): Workshop => WORKSHOPS.find((w) => w.lessons.includes(lesson)) ?? WORKSHOPS[0];

/** The lessons one squad meeting covers, leaving out any staff have not opened. */
export const openLessons = (lesson: number, openWeek: number): number[] => workshopOf(lesson).lessons.filter((n) => n <= openWeek);

const LONG_PARTS = [10, 10, 45, 15, 10];
/** The squad meeting's run sheet: 60 minutes for workshop 1, 90 for the others. */
export function sessionParts(lesson: number) {
  return workshopOf(lesson).number === 1 ? SESSION_PARTS.map((p) => ({ ...p })) : SESSION_PARTS.map((p, i) => ({ ...p, minutes: LONG_PARTS[i] }));
}
export const sessionMinutes = (lesson: number) => sessionParts(lesson).reduce((sum, p) => sum + p.minutes, 0);

/** The Monday to search for meeting times: the workshop's week, or next week once that has passed. */
export function meetingMonday(lesson: number, now = new Date()): string {
  const planned = workshopOf(lesson).monday;
  if (new Date(`${planned}T00:00:00Z`).getTime() + 6 * 86_400_000 > now.getTime()) return planned;
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  next.setUTCDate(next.getUTCDate() + ((8 - next.getUTCDay()) % 7 || 7));
  return next.toISOString().slice(0, 10);
}

export interface Exercise {
  /** Ticked through set_training_item, so it must look like w<lesson>-<letters>. */
  id: string;
  lesson: number;
  title: string;
  from: string;
  /** Heading in the Fellowship handbook. */
  heading: string;
  steps: readonly string[];
}

const NARRATIVE = { from: 'Worksheet: Developing your Public Narrative', heading: 'h.svhuad1eyt5w' };
const COACHING = { from: 'Worksheet: Coaching Stories', heading: 'h.8kl5zq77kcrz' };

export const EXERCISES: readonly Exercise[] = [
  { id: 'w1-exself', lesson: 1, title: 'Story of Self', ...NARRATIVE, steps: [
    'Pick one choice point: a challenge, the choice you made and what came of it.',
    'Draft your story around that moment.',
    'Tell it to a partner in 90 seconds.',
  ] },
  { id: 'w1-excoach', lesson: 1, title: 'Coach a story', ...COACHING, steps: [
    'Ask: "How did that go for you? Would you change anything?"',
    'Listen for the challenge, choice and outcome, their values and vivid details.',
    'Tell them what you will remember. Then swap.',
  ] },
  { id: 'w2-exus', lesson: 2, title: 'Story of Us', ...NARRATIVE, steps: [
    'Name the "us" and the values you share.',
    'Pick a challenge your community faced, the choice it made and the outcome.',
    'Tell it, and end with what gives you hope.',
  ] },
  { id: 'w2-excoach', lesson: 2, title: 'Coaching rounds', ...COACHING, steps: [
    'Work in threes: coach, storyteller and observer.',
    'The coach asks before advising.',
    'The observer says who owned the next step. Rotate until everyone has had each role.',
  ] },
  { id: 'w3-exteam', lesson: 3, title: 'Team agreement', from: 'Lesson: Structuring Teams', heading: 'h.bt0l2yclz3kk', steps: [
    'Write why your team exists.',
    'Agree who does what, and one working norm.',
    'Agree how you will ask for help or raise a concern.',
  ] },
  { id: 'w4-exnow', lesson: 4, title: 'Story of Now', ...NARRATIVE, steps: [
    'Name the urgent challenge, and the future if we act or do not.',
    'End with a hard ask: one action, now. Tell it in 90 seconds.',
    'Afterwards, put your Self, Us and Now together.',
  ] },
  { id: 'w4-expower', lesson: 4, title: 'Tracking down the power', from: 'Worksheet: Tracking down the power', heading: 'h.2p4f0ujhkapw', steps: [
    'As a team, map the actors: leadership, constituency, support, competition, opposition.',
    'Place each on the field of play, from most interest in change to most interest in keeping things as they are.',
    'Debrief: who is on the sidelines, and what would move them? Use groups and roles, never real names.',
  ] },
];

export const workshopExercises = (workshop: Workshop) => EXERCISES.filter((e) => workshop.lessons.includes(e.lesson));
