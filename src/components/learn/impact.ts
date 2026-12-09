import { TRACKS } from './content';
import { lessonKey, ROLES } from './path';
import type { Track } from './types';

/**
 * Learning Hub impact (#82, phase 4): aggregates over every member's rows, for the staff
 * dashboard. Pure; no React, no Supabase. Outputs counts only — never a user id.
 */

export interface ProgressRow {
  user_id: string;
  track_id: string;
  lesson_id: string;
  minutes_saved: number | null;
  completed_at: string;
}

export interface ProfileRow {
  user_id: string;
  role: string;
}

/** Groups smaller than this are shown as "fewer than 5", so no one is singled out. */
export const SMALL_GROUP = 5;

export interface TrackImpact {
  trackId: string;
  title: string;
  /** Members with at least one lesson done in this track. */
  started: number;
  /** Members with every lesson done (badges). */
  completed: number;
  lessonsCompleted: number;
}

export interface Impact {
  members: number;
  lessonsCompleted: number;
  minutesSaved: number;
  /** Members who reported any time saved. */
  membersReportingTime: number;
  tracks: TrackImpact[];
  /** Members per skills-check role; null where the group is under SMALL_GROUP. */
  roles: { role: string; label: string; members: number | null }[];
  /** Lessons completed per calendar month (YYYY-MM), oldest first. */
  byMonth: { month: string; lessons: number }[];
}

export function summarizeImpact(
  progress: ProgressRow[],
  profiles: ProfileRow[],
  tracks: readonly Track[] = TRACKS,
): Impact {
  const known = new Set(tracks.flatMap((t) => t.lessons.map((l) => lessonKey(t.id, l.id))));
  // Rows for lessons since renamed or removed are ignored rather than miscounted.
  const rows = progress.filter((r) => known.has(lessonKey(r.track_id, r.lesson_id)));

  const byUser = new Map<string, Set<string>>();
  let minutesSaved = 0;
  const reporting = new Set<string>();
  const months = new Map<string, number>();
  for (const r of rows) {
    if (!byUser.has(r.user_id)) byUser.set(r.user_id, new Set());
    byUser.get(r.user_id)!.add(lessonKey(r.track_id, r.lesson_id));
    if (r.minutes_saved && r.minutes_saved > 0) {
      minutesSaved += r.minutes_saved;
      reporting.add(r.user_id);
    }
    const month = r.completed_at.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
  }

  const trackImpact = tracks.map((t) => {
    const keys = t.lessons.map((l) => lessonKey(t.id, l.id));
    let started = 0;
    let completed = 0;
    let lessonsCompleted = 0;
    for (const done of byUser.values()) {
      const n = keys.filter((k) => done.has(k)).length;
      lessonsCompleted += n;
      if (n > 0) started += 1;
      if (n === keys.length) completed += 1;
    }
    return { trackId: t.id, title: t.title, started, completed, lessonsCompleted };
  });

  const roleCounts = new Map<string, number>();
  for (const p of profiles) roleCounts.set(p.role, (roleCounts.get(p.role) ?? 0) + 1);
  const roles = ROLES.map((r) => {
    const n = roleCounts.get(r.id) ?? 0;
    return { role: r.id, label: r.label, members: n >= SMALL_GROUP ? n : n === 0 ? 0 : null };
  });

  return {
    members: byUser.size,
    lessonsCompleted: rows.length,
    minutesSaved,
    membersReportingTime: reporting.size,
    tracks: trackImpact,
    roles,
    byMonth: [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, lessons]) => ({ month, lessons })),
  };
}

/** Comma-separated export of the aggregates (no user ids), for a board or funder report. */
export function impactCsv(impact: Impact): string {
  const lines = [
    'metric,value',
    `members learning,${impact.members}`,
    `lessons completed,${impact.lessonsCompleted}`,
    `hours saved (self-reported),${(impact.minutesSaved / 60).toFixed(1)}`,
    `members reporting time saved,${impact.membersReportingTime}`,
    '',
    'track,members started,members completed,lessons completed',
    ...impact.tracks.map((t) => `"${t.title.replace(/"/g, '""')}",${t.started},${t.completed},${t.lessonsCompleted}`),
  ];
  return lines.join('\n') + '\n';
}
