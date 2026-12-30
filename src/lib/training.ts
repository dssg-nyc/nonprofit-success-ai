// The training path (#124): who sees which section, and how the four weeks map onto the
// journey map. Who gets in at all is trainingGate.ts.

import type { ClientJourneyStepStatus, JourneyQuest } from './clientJourney';
import { TRAINING_WEEKS } from './trainingContent';
import type { TrainingRole } from './trainingGate';

export type TrainingSectionId =
  | 'home' | 'class' | 'exercises' | 'homework' | 'readings' | 'videos' | 'teach' | 'quiz' | 'checkins' | 'tasks' | 'squad'
  | 'session' | 'submission' | 'help' | 'network' | 'profile';

interface TrainingSection {
  id: TrainingSectionId;
  label: string;
}

const HOME: TrainingSection = { id: 'home', label: 'My journey' };
const HOMEWORK: TrainingSection = { id: 'homework', label: 'Homework' };
const EXERCISES: TrainingSection = { id: 'exercises', label: 'Team exercises' };

const FELLOW: { heading: string; items: TrainingSection[] }[] = [
  {
    heading: 'Learn',
    items: [HOME, { id: 'class', label: 'Sunday class' }, HOMEWORK, { id: 'readings', label: 'Readings' }, { id: 'videos', label: 'Videos' }, EXERCISES, { id: 'submission', label: 'My submission' }, { id: 'help', label: 'Get help' }],
  },
  {
    heading: 'Lead my squad',
    items: [
      { id: 'teach', label: 'Teach' },
      { id: 'checkins', label: 'Check-ins' },
      { id: 'tasks', label: 'Feedback' },
      { id: 'squad', label: 'My squad' },
      { id: 'quiz', label: 'Weekly quiz' },
    ],
  },
];

const ASSOCIATE: typeof FELLOW = [
  {
    heading: 'Learn',
    items: [HOME, HOMEWORK, { id: 'readings', label: 'Readings' }, { id: 'videos', label: 'Videos' }, { id: 'session', label: 'Squad session' }, EXERCISES],
  },
  {
    heading: 'Show my work',
    items: [{ id: 'submission', label: 'My submission' }, { id: 'quiz', label: 'Weekly quiz' }, { id: 'help', label: 'Get help' }],
  },
];

/** The left panel, in groups. An Associate never gets the Fellow's squad tools. */
export function trainingSections(role: TrainingRole) {
  return role === 'fellow' ? FELLOW : ASSOCIATE;
}

export type TrainingMenuView = 'workspace' | 'network' | 'profile';

export const TRAINING_MENU: { id: TrainingMenuView; label: string }[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'network', label: 'Network' },
  { id: 'profile', label: 'Profile' },
];

/** The section a URL names, or null when this role may not open it. */
export function openSection(role: TrainingRole, slug: string | undefined): TrainingSectionId | null {
  if (!slug) return 'home';
  if (slug === 'network' || slug === 'profile') return slug;
  return trainingSections(role).flatMap((g) => g.items).find((s) => s.id === slug)?.id ?? null;
}

/** The week in the URL, or the week the cohort is on. */
export function weekFromSearch(search: string, openWeek = 1): number {
  const n = Number(new URLSearchParams(search).get('week'));
  return Number.isInteger(n) && n >= 1 && n <= TRAINING_WEEKS.length ? n : openWeek;
}

/** A training link that keeps the preview role, and the week unless a new one is given. */
export function trainingPath(section: TrainingSectionId, search: string, week?: number): string {
  const params = new URLSearchParams(search);
  if (week) params.set('week', String(week));
  const query = params.toString();
  return `/training${section === 'home' ? '' : `/${section}`}${query ? `?${query}` : ''}`;
}

export interface TrainingStop {
  id: string;
  title: string;
  summary: string;
  status: ClientJourneyStepStatus;
  quests: readonly JourneyQuest[];
  path: string;
}

/** The four weeks as stops on the journey map. A past week counts as cleared only once it is finished. */
export function trainingStops(currentWeek: number, search: string, finished: ReadonlySet<number>): TrainingStop[] {
  return TRAINING_WEEKS.map((w, i) => ({
    id: w.id,
    title: w.title,
    summary: w.goal,
    status: i + 1 === currentWeek ? 'current' : i + 1 < currentWeek && finished.has(i + 1) ? 'completed' : 'upcoming',
    quests: w.prep,
    path: trainingPath('readings', search, i + 1),
  }));
}
