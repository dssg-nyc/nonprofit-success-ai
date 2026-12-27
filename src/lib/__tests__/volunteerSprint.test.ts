import { describe, expect, it } from 'vitest';
import { SPRINT_HOURS, SPRINT_STAGES, TEAM_MAX, canJoinTeam, sprintState } from '../volunteerSprint';

const start = new Date('2027-01-02T14:00:00Z');
const after = (hours: number) => new Date(start.getTime() + hours * 3_600_000);

describe('sprint stages', () => {
  it('cover all 48 hours with no gap or overlap', () => {
    expect(SPRINT_STAGES[0].fromHour).toBe(0);
    expect(SPRINT_STAGES[SPRINT_STAGES.length - 1].toHour).toBe(SPRINT_HOURS);
    SPRINT_STAGES.slice(1).forEach((s, i) => expect(s.fromHour).toBe(SPRINT_STAGES[i].toHour));
  });
});

describe('sprintState', () => {
  it('waits for Start', () => {
    expect(sprintState(null, start)).toEqual({ status: 'not_started', msLeft: 48 * 3_600_000, stageIndex: null });
  });

  it('counts down and moves through the stages', () => {
    expect(sprintState(start, start)).toMatchObject({ status: 'running', stageIndex: 0 });
    expect(sprintState(start, after(4))).toMatchObject({ stageIndex: 1 });
    expect(sprintState(start, after(47.5))).toMatchObject({ stageIndex: 4, msLeft: 1_800_000 });
  });

  it('closes at exactly 48 hours and stays closed', () => {
    expect(sprintState(start, after(48))).toEqual({ status: 'closed', msLeft: 0, stageIndex: null });
    expect(sprintState(start, after(500)).status).toBe('closed');
  });

  it('never grants more than 48 hours, and fails closed on a bad date', () => {
    expect(sprintState(after(1), start).msLeft).toBe(48 * 3_600_000);
    expect(sprintState(new Date('nope'), start).status).toBe('closed');
  });
});

describe('canJoinTeam', () => {
  it('stops at five', () => {
    expect(canJoinTeam(TEAM_MAX - 1)).toBe(true);
    expect(canJoinTeam(TEAM_MAX)).toBe(false);
    expect(canJoinTeam(-1)).toBe(false);
  });
});
