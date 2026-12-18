import type { EngagementStage, EngagementStatus } from '../types/index.js';
import type { ClientJourneyStepId, ClientJourneyStepState } from './clientJourney.js';

/**
 * Pure helpers for the journey's celebrations, decision screen and staff metrics (#90).
 * No React, no storage, no Supabase.
 */

/** DSSG's decision on an application (journey_status.decision, 0013_journey). */
export type JourneyDecision = 'in_review' | 'approved' | 'redirected' | 'declined';

export const JOURNEY_DECISIONS: readonly JourneyDecision[] = ['in_review', 'approved', 'redirected', 'declined'];

export function isJourneyDecision(value: unknown): value is JourneyDecision {
  return typeof value === 'string' && (JOURNEY_DECISIONS as readonly string[]).includes(value);
}

/** A decision that ends the journey here: show the kind "not right now" screen. */
export function isClosedDecision(decision: JourneyDecision | null | undefined): boolean {
  return decision === 'redirected' || decision === 'declined';
}

/** What a client sees about their DSSG contact and decision. */
export interface JourneyStatusView {
  decision: JourneyDecision;
  reason: string | null;
  contactName: string | null;
  contactRole: string | null;
}

/**
 * Steps completed now that were not completed when the client last looked: these are the
 * milestones to celebrate. `seen` is null on a first visit, which sets a baseline instead
 * of celebrating everything at once.
 */
export function newlyCompletedSteps(
  steps: readonly ClientJourneyStepState[],
  seen: ReadonlySet<string> | null,
): ClientJourneyStepState[] {
  if (seen === null) return [];
  return steps.filter((s) => s.status === 'completed' && !seen.has(s.id));
}

export function completedStepIds(steps: readonly ClientJourneyStepState[]): ClientJourneyStepId[] {
  return steps.filter((s) => s.status === 'completed').map((s) => s.id);
}

export function parseSeenSteps(raw: string | null): Set<string> | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : null;
  } catch {
    return null;
  }
}

/** Every step done: the journey ends at Ready to build. */
export function isJourneyComplete(steps: readonly ClientJourneyStepState[]): boolean {
  return steps.length > 0 && steps.every((s) => s.status === 'completed');
}

// --- Staff metrics -----------------------------------------------------------

export interface StageRow {
  stage: EngagementStage;
  status: EngagementStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StageMetric {
  stage: EngagementStage;
  inProgress: number;
  completed: number;
  /** Median days from the stage opening to completing it; null with no completed rows. */
  medianDaysToComplete: number | null;
  /** Median days the in-progress rows have been open so far; null when none are. */
  medianDaysOpen: number | null;
}

const DAY_MS = 86_400_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const m = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(m * 10) / 10;
}

/**
 * Time in each stage, from the stage rows staff can read. A stage row is created when the
 * stage opens and updated when it completes, so updatedAt − createdAt approximates the
 * time it took. An estimate until stage events are timed precisely.
 */
export function stageMetrics(
  rows: readonly StageRow[],
  stages: readonly EngagementStage[],
  now: Date = new Date(),
): StageMetric[] {
  return stages.map((stage) => {
    const mine = rows.filter((r) => r.stage === stage);
    const done = mine.filter((r) => r.status === 'completed');
    const open = mine.filter((r) => r.status === 'in_progress');
    return {
      stage,
      inProgress: open.length,
      completed: done.length,
      medianDaysToComplete: median(done.map((r) => (r.updatedAt.getTime() - r.createdAt.getTime()) / DAY_MS)),
      medianDaysOpen: median(open.map((r) => (now.getTime() - r.createdAt.getTime()) / DAY_MS)),
    };
  });
}
