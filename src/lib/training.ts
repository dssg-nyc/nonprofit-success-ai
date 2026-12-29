// The training path (#124, phase 1): which sections a cohort learner sees after sign-in.
// Behind VITE_TRAINING_ENABLED, off by default. The role is never read from the browser:
// it comes from the enrollment row once the migration is applied. Until then only a
// dev-only preview sets it.

export type TrainingRole = 'fellow' | 'associate';

export interface TrainingSection {
  id: string;
  label: string;
}

const WEEK: TrainingSection[] = [
  { id: 'week', label: 'Week overview' },
  { id: 'readings', label: 'Readings' },
  { id: 'videos', label: 'Videos' },
  { id: 'quiz', label: 'End-of-week quiz' },
];

const FELLOW_ONLY: TrainingSection[] = [
  { id: 'teach', label: 'Teach my squad' },
  { id: 'checkins', label: 'Sign-ins and attendance' },
  { id: 'tasks', label: 'Tasks and feedback' },
  { id: 'squad', label: 'Squad list' },
];

const ASSOCIATE_ONLY: TrainingSection[] = [
  { id: 'submission', label: 'My submission' },
  { id: 'help', label: 'Help and rematch' },
];

/** The left-hand sections for a role. Associates never see the Fellow's squad tools. */
export function trainingSections(role: TrainingRole): TrainingSection[] {
  return role === 'fellow' ? [...WEEK, ...FELLOW_ONLY] : [...WEEK, ...ASSOCIATE_ONLY];
}

/** Off unless the build sets the flag to 'true'. */
export function trainingEnabled(flag: string | undefined = import.meta.env?.VITE_TRAINING_ENABLED): boolean {
  return flag === 'true';
}

/** The role named by a dev-only preview query, e.g. ?preview=fellow. Null in production builds. */
export function trainingPreviewRole(search: string, isDev: boolean = !!import.meta.env?.DEV): TrainingRole | null {
  if (!isDev) return null;
  const value = new URLSearchParams(search).get('preview');
  return value === 'fellow' || value === 'associate' ? value : null;
}
