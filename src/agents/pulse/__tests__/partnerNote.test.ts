import { describe, expect, it } from "vitest";
import { computePulseSignal, STAGE_WINDOW_DAYS } from "../health";
import { partnerPulseNote } from "../partnerNote";
import type { PulseInput } from "../../../types/pulse";

const BASE: PulseInput = {
  engagementId: "e-001",
  stage: "scoping",
  daysSinceLastEvent: 3,
  daysInStage: 10,
  lastEventWasBlocker: false,
  hasPlan: true,
};

const note = (overrides: Partial<PulseInput> = {}) => {
  const input = { ...BASE, ...overrides };
  return partnerPulseNote(computePulseSignal(input), input.stage);
};

describe("partnerPulseNote", () => {
  it("states how long the step has been open and when something last happened", () => {
    expect(note()).toEqual({
      elapsed: "This step has been open for 10 days.",
      lastActivity: "Last activity was 3 days ago.",
      overdue: false,
    });
  });

  it("uses singular and same-day wording", () => {
    expect(note({ daysInStage: 1, daysSinceLastEvent: 1 })).toMatchObject({
      elapsed: "This step has been open for 1 day.",
      lastActivity: "Last activity was 1 day ago.",
    });
    expect(note({ daysInStage: 0, daysSinceLastEvent: 0 })).toMatchObject({
      elapsed: "This step opened today.",
      lastActivity: "Last activity was today.",
    });
  });

  it("says nothing about activity when none is recorded, and does not call it overdue", () => {
    // Staff see at_risk here; for the partner, no events is the normal case at launch.
    expect(note({ daysSinceLastEvent: null })).toMatchObject({ lastActivity: null, overdue: false });
  });

  it("is overdue only past the stage window, not for silence or a blocker", () => {
    const window = STAGE_WINDOW_DAYS.scoping;
    expect(note({ daysInStage: window }).overdue).toBe(false);
    expect(note({ daysInStage: window + 1 }).overdue).toBe(true);
    expect(note({ daysSinceLastEvent: 40 }).overdue).toBe(false);
    expect(note({ lastEventWasBlocker: true }).overdue).toBe(false);
  });

  it("is never overdue for a stage with no window", () => {
    expect(note({ stage: "unknown_stage", daysInStage: 400 }).overdue).toBe(false);
  });

  it("never carries the staff signal's status or reasons", () => {
    const text = JSON.stringify(note({ daysSinceLastEvent: 40, lastEventWasBlocker: true, hasPlan: false }));
    expect(text).not.toMatch(/stalled|at.risk|blocker|assessment/i);
  });
});
