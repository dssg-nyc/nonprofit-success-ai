/**
 * Learning path (#82, phase 2): pure functions over the content registry and a member's
 * progress, so the order lessons are suggested in is tested rather than buried in a
 * component. No React, no Supabase.
 */

import { TRACKS } from './content';
import type { Track } from './types';

export const ROLES = [
  { id: 'executive', label: 'Executive director / leadership' },
  { id: 'development', label: 'Development & fundraising' },
  { id: 'programs', label: 'Programs & services' },
  { id: 'operations', label: 'Operations & admin' },
  { id: 'volunteer', label: 'Volunteer or board member' },
  { id: 'other', label: 'Something else' },
] as const;
export type Role = (typeof ROLES)[number]['id'];

export const TOOLS = [
  { id: 'sheets', label: 'Google Sheets or Excel' },
  { id: 'docs', label: 'Google Docs or Word' },
  { id: 'gmail', label: 'Gmail or Outlook' },
  { id: 'crm', label: 'A donor CRM' },
  { id: 'forms', label: 'Google Forms' },
  { id: 'ai', label: 'An AI assistant already' },
] as const;
export type ToolId = (typeof TOOLS)[number]['id'];

export const TIME_DRAINS = [
  { id: 'grant-writing', label: 'Writing grants and reports' },
  { id: 'spreadsheets', label: 'Spreadsheets and data' },
  { id: 'email-meetings', label: 'Email, meetings and documents' },
  { id: 'donor-records', label: 'Donor records and thank-yous' },
  { id: 'volunteers', label: 'Recruiting and scheduling volunteers' },
  { id: 'finding-funders', label: 'Finding funders and tracking deadlines' },
  { id: 'major-donors', label: 'Major donors and long-term gifts' },
  { id: 'presentations', label: 'Presentations and board decks' },
  { id: 'processes', label: 'Procedures, planning and policies' },
  { id: 'other', label: 'Something else' },
] as const;
export type TimeDrain = (typeof TIME_DRAINS)[number]['id'];

export interface LearningProfile {
  role: Role;
  tools: ToolId[];
  timeDrain: TimeDrain;
}

/** Completed lessons as "trackId/lessonId" keys. */
export type Completed = ReadonlySet<string>;

export const lessonKey = (trackId: string, lessonId: string) => `${trackId}/${lessonId}`;

const DRAIN_TRACK: Record<TimeDrain, string | null> = {
  'grant-writing': 'grant-writing',
  spreadsheets: 'google-sheets',
  'email-meetings': 'google-workspace',
  'donor-records': 'crm-donor-data',
  volunteers: 'volunteer-engagement',
  'finding-funders': 'grant-search',
  'major-donors': 'endowment-major-gifts',
  presentations: 'presentations',
  processes: 'operations-programs',
  other: null,
};

const ROLE_TRACK: Record<Role, string | null> = {
  executive: 'grant-writing',
  development: 'crm-donor-data',
  programs: 'google-sheets',
  operations: 'operations-programs',
  volunteer: 'volunteer-engagement',
  other: null,
};

const TOOL_TRACK: Record<ToolId, string | null> = {
  sheets: 'google-sheets',
  docs: 'google-workspace',
  gmail: 'google-workspace',
  crm: 'crm-donor-data',
  forms: 'volunteer-engagement',
  ai: null,
};

/**
 * Tracks in the order this member should take them: required tracks first, then the track
 * for their biggest time drain, their role's default, the tools they use, then the rest in
 * registry order. Without a profile, registry order (which already puts required first).
 */
export function orderTracks(profile: LearningProfile | null, tracks: readonly Track[] = TRACKS): Track[] {
  const wanted: string[] = tracks.filter((t) => t.required).map((t) => t.id);
  if (profile) {
    const picks = [DRAIN_TRACK[profile.timeDrain], ROLE_TRACK[profile.role], ...profile.tools.map((t) => TOOL_TRACK[t])];
    for (const id of picks) if (id) wanted.push(id);
  }
  for (const t of tracks) wanted.push(t.id);
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const id of wanted) {
    const track = tracks.find((t) => t.id === id);
    if (track && !seen.has(id)) {
      seen.add(id);
      out.push(track);
    }
  }
  return out;
}

export interface NextLesson {
  trackId: string;
  trackTitle: string;
  lessonId: string;
  lessonTitle: string;
  minutes: number;
}

/** The first lesson not yet completed, walking tracks in recommended order; null when all are done. */
export function recommend(
  profile: LearningProfile | null,
  completed: Completed,
  tracks: readonly Track[] = TRACKS,
): NextLesson | null {
  for (const track of orderTracks(profile, tracks)) {
    const lesson = track.lessons.find((l) => !completed.has(lessonKey(track.id, l.id)));
    if (lesson) {
      return { trackId: track.id, trackTitle: track.title, lessonId: lesson.id, lessonTitle: lesson.title, minutes: lesson.minutes };
    }
  }
  return null;
}

/** Tracks whose every lesson is completed: the member's badges. */
export function earnedBadges(completed: Completed, tracks: readonly Track[] = TRACKS): Track[] {
  return tracks.filter((t) => t.lessons.length > 0 && t.lessons.every((l) => completed.has(lessonKey(t.id, l.id))));
}

/** Lessons done in one track, for "2 of 4" labels. */
export function trackProgress(track: Track, completed: Completed): number {
  return track.lessons.filter((l) => completed.has(lessonKey(track.id, l.id))).length;
}

const isOneOf = <T extends string>(list: readonly { id: T }[], v: unknown): v is T =>
  typeof v === 'string' && list.some((x) => x.id === v);

/** Parse a learning_profiles row; null when it is missing or holds a value the UI doesn't know. */
export function parseProfile(
  row: { role: string; tools: string[]; time_drain: string | null } | null,
): LearningProfile | null {
  if (!row || !isOneOf(ROLES, row.role)) return null;
  const timeDrain = row.time_drain ?? 'other';
  if (!isOneOf(TIME_DRAINS, timeDrain)) return null;
  return { role: row.role, timeDrain, tools: row.tools.filter((t): t is ToolId => isOneOf(TOOLS, t)) };
}
