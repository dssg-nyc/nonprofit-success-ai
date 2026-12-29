// The training path (#124): who sees which section, and how the four weeks map onto the
// journey map. Behind VITE_TRAINING_ENABLED, off by default. The role comes from the enrollment
// (my_training_role in 0017_training); a preview, on the test site and in
// local work only, can set it to show sample data.

import type { ClientJourneyStepStatus, JourneyQuest } from './clientJourney';
import { TEST_HOST } from './loginIntent';
import { TRAINING_WEEKS } from './trainingContent';

export type TrainingRole = 'fellow' | 'associate';

export type TrainingSectionId =
  | 'home' | 'readings' | 'videos' | 'teach' | 'quiz' | 'checkins' | 'tasks' | 'squad'
  | 'session' | 'submission' | 'help' | 'network' | 'profile';

export interface TrainingSection {
  id: TrainingSectionId;
  label: string;
}

const HOME: TrainingSection = { id: 'home', label: 'My journey' };

const FELLOW: { heading: string; items: TrainingSection[] }[] = [
  {
    heading: 'Learn',
    items: [HOME, { id: 'readings', label: 'Readings' }, { id: 'videos', label: 'Videos' }, { id: 'submission', label: 'My submission' }],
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
    items: [HOME, { id: 'readings', label: 'Readings' }, { id: 'videos', label: 'Videos' }, { id: 'session', label: 'Squad session' }],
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

/** The four weeks as stops on the journey map. */
export function trainingStops(currentWeek: number, search: string): TrainingStop[] {
  return TRAINING_WEEKS.map((w, i) => ({
    id: w.id,
    title: w.title,
    summary: w.goal,
    status: i + 1 < currentWeek ? 'completed' : i + 1 === currentWeek ? 'current' : 'upcoming',
    quests: w.prep,
    path: trainingPath('readings', search, i + 1),
  }));
}

/** Off unless the build sets the flag to 'true'. */
export function trainingEnabled(flag: string | undefined = import.meta.env?.VITE_TRAINING_ENABLED): boolean {
  return flag === 'true';
}

/** The role named by a preview query, e.g. ?preview=fellow. Local work and the test site only: null on the official portal. */
export function trainingPreviewRole(
  search: string,
  allowed: boolean = !!import.meta.env?.DEV || globalThis.location?.hostname === TEST_HOST,
): TrainingRole | null {
  if (!allowed) return null;
  const value = new URLSearchParams(search).get('preview');
  return value === 'fellow' || value === 'associate' ? value : null;
}
