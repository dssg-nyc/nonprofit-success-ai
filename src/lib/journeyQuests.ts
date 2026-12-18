import type { ClientJourneyStep } from './clientJourney.js';

/**
 * Readiness quests (#87): which quests a client has checked off.
 *
 * Phase 1 keeps the checked ids in the browser, per user, under one key. The
 * value is a list of quest ids only: no free text, nothing about people (#28).
 * Phase 2 moves this to an own-row table (docs/client-journey-vision.md).
 *
 * Pure: no React, no storage access. The hook in components/client reads and
 * writes storage with these helpers.
 */

export function questStorageKey(userId: string): string {
  return `dssg.journeyQuests.v1.${userId}`;
}

/** Parse stored ids, dropping anything that is not a known quest id. */
export function parseCheckedQuests(raw: string | null, knownIds: ReadonlySet<string>): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && knownIds.has(id)));
  } catch {
    return new Set();
  }
}

export function toggleQuest(checked: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(checked);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export interface QuestProgress {
  done: number;
  total: number;
}

export function questProgress(step: Pick<ClientJourneyStep, 'quests'>, checked: ReadonlySet<string>): QuestProgress {
  const quests = step.quests ?? [];
  return { done: quests.filter((q) => checked.has(q.id)).length, total: quests.length };
}

/** Every quest id on the map, for validating what storage holds. */
export function allQuestIds(steps: readonly Pick<ClientJourneyStep, 'quests'>[]): Set<string> {
  return new Set(steps.flatMap((s) => (s.quests ?? []).map((q) => q.id)));
}
