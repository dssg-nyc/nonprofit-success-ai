import { STAGE_WINDOW_DAYS } from "./health.js";
import type { PulseSignal } from "../../types/pulse.js";

/** What a partner sees of Pulse on their journey page. */
export interface PartnerPulseNote {
  /** How long the step has been open. */
  elapsed: string;
  /** When something last happened, or null when no activity is recorded. */
  lastActivity: string | null;
  /** The step has been open longer than its expected window. */
  overdue: boolean;
}

function days(n: number): string {
  return n === 1 ? "1 day" : `${n} days`;
}

/**
 * Pulse's signal in the partner's words. The staff signal's `status` and `reasons` are
 * never shown: they are written for staff ("stalled", "raised blocker", "no linked
 * assessment"), and "no recorded activity" is the normal case while little writes events,
 * so it must not read as a problem. Only two facts cross over, both counts of days, and
 * `overdue` is set by the stage window alone.
 */
export function partnerPulseNote(signal: PulseSignal, stage: string): PartnerPulseNote {
  const window = STAGE_WINDOW_DAYS[stage];
  return {
    elapsed:
      signal.daysInStage === 0
        ? "This step opened today."
        : `This step has been open for ${days(signal.daysInStage)}.`,
    lastActivity:
      signal.daysSinceLastEvent === null
        ? null
        : signal.daysSinceLastEvent === 0
          ? "Last activity was today."
          : `Last activity was ${days(signal.daysSinceLastEvent)} ago.`,
    overdue: window !== undefined && signal.daysInStage > window,
  };
}
