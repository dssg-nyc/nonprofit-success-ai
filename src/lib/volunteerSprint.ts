/**
 * Rules of the 48-hour volunteer sprint (#108). Pure functions of two timestamps, so the
 * screen and (later) the server can agree on when a sprint is open. A browser clock is for
 * display only: closing a sprint has to be enforced server-side.
 */

export const SPRINT_HOURS = 48;
export const TEAM_MAX = 5;

const HOUR_MS = 60 * 60 * 1000;

export interface SprintStage {
  name: string;
  fromHour: number;
  toHour: number;
  goal: string;
}

export const SPRINT_STAGES: readonly SprintStage[] = [
  { name: 'Kickoff', fromHour: 0, toHour: 4, goal: 'Meet your team and read the scoped outcome.' },
  { name: 'Set up', fromHour: 4, toHour: 8, goal: 'Get into the tools and the project repository.' },
  { name: 'Build', fromHour: 8, toHour: 36, goal: 'Build the scoped outcome together.' },
  { name: 'Test', fromHour: 36, toHour: 44, goal: 'Check the work against the scope and fix what breaks.' },
  { name: 'Ship', fromHour: 44, toHour: 48, goal: 'Push to the main repository and write the handoff.' },
];

export type SprintStatus = 'not_started' | 'running' | 'closed';

export interface SprintState {
  status: SprintStatus;
  msLeft: number;
  /** Index into SPRINT_STAGES while running, otherwise null. */
  stageIndex: number | null;
}

export function sprintState(startedAt: Date | null, now: Date): SprintState {
  const total = SPRINT_HOURS * HOUR_MS;
  if (!startedAt) return { status: 'not_started', msLeft: total, stageIndex: null };
  // A start slightly ahead of this clock counts as just started, never as more than 48 hours.
  const elapsed = Math.max(0, now.getTime() - startedAt.getTime());
  // An unreadable start time fails closed.
  if (!Number.isFinite(elapsed) || elapsed >= total) return { status: 'closed', msLeft: 0, stageIndex: null };
  const hour = elapsed / HOUR_MS;
  return {
    status: 'running',
    msLeft: total - elapsed,
    stageIndex: SPRINT_STAGES.findIndex((s) => hour >= s.fromHour && hour < s.toHour),
  };
}

/** Whether one more volunteer fits on a team that has `size` members. */
export function canJoinTeam(size: number): boolean {
  return Number.isInteger(size) && size >= 0 && size < TEAM_MAX;
}
