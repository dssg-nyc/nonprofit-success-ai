// The guided walk through the training workspace (#132): one stop per section, in menu order.

import { TRAINING_MENU, trainingSections, type TrainingSectionId } from './training';
import type { TrainingRole } from './trainingGate';

export interface TourStop {
  section: TrainingSectionId;
  title: string;
  about: string;
  todo: string;
}

type Copy = Omit<TourStop, 'section'>;

const SHARED: Record<Exclude<TrainingSectionId, 'submission' | 'quiz' | 'home'>, Copy> = {
  class: { title: 'Sunday class', about: 'What you learn each Sunday, with the team exercises from the handbook.', todo: 'Come to all three. Missing one ends your Fellowship.' },
  exercises: { title: 'Team exercises', about: 'Stories, coaching and power mapping, done out loud together.', todo: 'Do them in your meeting, then tick them.' },
  homework: { title: 'Homework', about: 'Your reading and lectures for the three leadership workshops, with the handbook pages for each.', todo: 'Do this before each workshop.' },
  readings: { title: 'Readings', about: 'The handbook pieces for each week, and a short checklist to get ready.', todo: 'Pick a week, open each reading, then tick the list.' },
  videos: { title: 'Videos', about: "A step-by-step demo of the lesson's skill.", todo: 'Press Play, then mark it seen.' },
  teach: { title: 'Teach', about: 'Your meeting time, run sheet and exercises for your squad, with a live clock.', todo: 'Confirm a suggested time, run the meeting, then record who came.' },
  checkins: { title: 'Check-ins', about: "Who in your squad is ready: prep, video, work and quiz.", todo: 'Look before you teach, and fix attendance after.' },
  tasks: { title: 'Feedback', about: 'The work your squad sends you.', todo: 'Accept it or ask for one change, ideally within 48 hours.' },
  squad: { title: 'My squad', about: 'Your people, each with one next step.', todo: 'Use it to decide who to nudge.' },
  session: { title: 'Squad session', about: 'When your squad meets, when you are free, and how the meeting runs.', todo: 'Mark when you are free, check the time and bring your draft.' },
  help: { title: 'Get help', about: 'A missed session, something that will not open, or a squad that does not fit.', todo: 'Ask early. Staff read every request.' },
  network: { title: 'Network', about: 'Where you sit among chapters, Fellows and Associates. The numbers are a sample for now.', todo: 'Pick a region to see its counts.' },
  profile: { title: 'Profile', about: 'Your region, time zone and the times that work for you.', todo: 'Save your times so you can be matched with a squad.' },
};

function copy(role: TrainingRole, id: TrainingSectionId): Copy {
  const fellow = role === 'fellow';
  if (id === 'home') return { title: 'My journey', about: "Your home base: your next step, your badges and the four-lesson map.", todo: 'Start here each time you sign in.' };
  if (id === 'submission') return { title: 'My submission', about: "The one piece of work each week asks you to make.", todo: fellow ? 'Write it and send it to staff.' : 'Write it and send it to your Fellow.' };
  if (id === 'quiz') return { title: 'Weekly quiz', about: "Three questions on each lesson. Your scores add up to completion.", todo: fellow ? 'Take it so you know where your squad may slip.' : 'Take it after your squad session.' };
  if (id === 'help' && fellow) return { ...SHARED.help, about: 'A missed session, something that will not open, or a change you need to take part.' };
  return SHARED[id];
}

export function tourStops(role: TrainingRole): TourStop[] {
  const ids: TrainingSectionId[] = [
    ...trainingSections(role).flatMap((g) => g.items.map((s) => s.id)),
    ...TRAINING_MENU.flatMap((m) => (m.id === 'workspace' ? [] : [m.id])),
  ];
  return ids.map((section) => ({ section, ...copy(role, section) }));
}
