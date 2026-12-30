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

const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The Monday to search for meeting times: the workshop's week until its Saturday is over where
 * the Fellow is, then the week they are in (the coming one on a Sunday).
 */
export function meetingMonday(lesson: number, now = new Date()): string {
  const planned = workshopOf(lesson).monday;
  // The Fellow's calendar date, held as UTC midnight so the arithmetic has no time zones in it.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (today <= Date.parse(planned) + 5 * DAY) return planned;
  const weekday = new Date(today).getUTCDay();
  return isoDay(today + (weekday === 0 ? 1 : 1 - weekday) * DAY);
}

/** "Feb 15 to 20", or "Mar 29 to Apr 3", for the Monday to Saturday starting on `monday`. */
export function weekLabel(monday: string): string {
  const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const from = day(Date.parse(monday));
  const to = day(Date.parse(monday) + 5 * DAY);
  return `${from} to ${from.slice(0, 3) === to.slice(0, 3) ? to.slice(4) : to}`;
}

export interface Exercise {
  /** Ticked through set_training_item, so it must look like w<lesson>-<letters>. */
  id: string;
  lesson: number;
  title: string;
  /** Where it comes from, saying plainly when it is not the handbook's own exercise. */
  from: string;
  /** What we added or changed. */
  ours?: string;
  /** Heading in the Fellowship handbook. */
  heading: string;
  steps: readonly string[];
}

const NARRATIVE = { from: 'Adapted from the worksheet: Developing your Public Narrative', heading: 'h.svhuad1eyt5w' };

export const EXERCISES: readonly Exercise[] = [
  { id: 'w1-exself', lesson: 1, title: 'Story of Self', ...NARRATIVE, ours: 'the partner and the 90-second limit.', steps: [
    'Pick one choice point: a challenge, the choice you made and what came of it.',
    'Draft your story around that moment.',
    'Tell it to a partner in 90 seconds.',
  ] },
  { id: 'w1-excoach', lesson: 1, title: 'Coach a story', from: 'Short version of the worksheet: Coaching Stories', heading: 'h.8kl5zq77kcrz', ours: 'swapping roles.', steps: [
    'Ask: "How did that go for you? Would you change anything?"',
    'Listen for the challenge, choice and outcome, their values and vivid details.',
    'Tell them what you will remember. Then swap.',
  ] },
  { id: 'w2-exus', lesson: 2, title: 'Story of Us', ...NARRATIVE, ours: 'telling it out loud to your group.', steps: [
    'Name the "us" and the values you share.',
    'Pick a challenge your community faced, the choice it made and the outcome.',
    'Tell it, and end with what gives you hope.',
  ] },
  { id: 'w2-excoach', lesson: 2, title: 'Coaching rounds', from: 'Our own exercise. Background: Coaching, a five-step process', heading: 'h.zavcmiq2xhs9', steps: [
    'Work in threes: coach, storyteller and observer.',
    'The coach asks before advising.',
    'The observer says who owned the next step. Rotate until everyone has had each role.',
  ] },
  { id: 'w3-exteam', lesson: 3, title: 'Team agreement', from: 'Lesson: Structuring Teams', heading: 'h.bt0l2yclz3kk', steps: [
    'Write why your team exists.',
    'Agree who does what, and one working norm.',
    'Agree how you will ask for help or raise a concern.',
  ] },
  { id: 'w4-exnow', lesson: 4, title: 'Story of Now', ...NARRATIVE, ours: 'the 90-second limit.', steps: [
    'Name the urgent challenge, and the future if we act or do not.',
    'End with a hard ask: one action, now. Tell it in 90 seconds.',
    'Afterwards, put your Self, Us and Now together.',
  ] },
  { id: 'w4-expower', lesson: 4, title: 'Tracking down the power', from: 'Adapted from the worksheet: Tracking down the power', heading: 'h.2p4f0ujhkapw', ours: 'groups and roles instead of people\'s names.', steps: [
    'As a team, map the actors: leadership, constituency, support, competition, opposition.',
    'Place each on the field of play, from most interest in change to most interest in keeping things as they are.',
    'Debrief: who is on the sidelines, and what would move them? Use groups and roles, never real names.',
  ] },
];

export const workshopExercises = (workshop: Workshop) => EXERCISES.filter((e) => workshop.lessons.includes(e.lesson));
