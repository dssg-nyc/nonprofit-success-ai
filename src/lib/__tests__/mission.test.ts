import { describe, expect, it } from 'vitest';
import {
  CHECKPOINTS,
  assignmentFrom,
  briefingLines,
  certificateDate,
  certificateFileName,
  certificateImpact,
  certificateName,
  certificateStatement,
  formatCountdown,
  missionEnd,
} from '../mission';
import { PRODUCTION_HOST, TEST_HOST, missionEnabled, missionPreviewEnabled } from '../loginIntent';
import { SPRINT_STAGES } from '../volunteerSprint';

describe('mission', () => {
  it('is on unless switched off, with the preview kept off the official portal', () => {
    expect(missionEnabled(undefined)).toBe(true);
    expect(missionEnabled('false')).toBe(false);
    expect(missionPreviewEnabled(TEST_HOST)).toBe(true);
    expect(missionPreviewEnabled(PRODUCTION_HOST)).toBe(false);
  });

  it('counts down in hours past a day and never goes negative', () => {
    expect(formatCountdown(48 * 3600 * 1000)).toBe('48:00:00');
    expect(formatCountdown(61_000)).toBe('00:01:01');
    expect(formatCountdown(-5)).toBe('00:00:00');
    expect(formatCountdown(Number.NaN)).toBe('00:00:00');
  });

  it('has checkpoints for every stage', () => {
    expect(CHECKPOINTS).toHaveLength(SPRINT_STAGES.length);
  });

  it('names the nonprofit in the briefing and the statement', () => {
    expect(briefingLines({ nonprofit: 'Test Org', objective: 'x' })[0]).toContain('Test Org');
    expect(certificateStatement('Test Org')).toContain('building for Test Org.');
  });

  it('adds the impact sentence only for a short, real effort', () => {
    expect(certificateImpact(' donor database cleanup effort. ')).toBe(
      'The volunteer made significant progress in the nonprofit’s donor database cleanup efforts.',
    );
    for (const bad of [undefined, null, '', 'ABC', '[effort]', '{{effort}}', 'TBD', 'We need help. '.repeat(20)]) {
      expect(certificateImpact(bad)).toBe('');
    }
  });

  it('turns the staff form into an assignment', () => {
    const code = '0f8fad5b-d9cb-469f-a165-70867728950e';
    const form = { team: `https://portal.nyc-dssg.org/join/${code}`, nonprofit: ' Test Org ', objective: 'A tool', effort: '' };
    expect(assignmentFrom(form)).toEqual({ ok: true, args: { p_invite_code: code, p_nonprofit: 'Test Org', p_objective: 'A tool' } });
    for (const bad of [{ team: 'nope' }, { nonprofit: ' ' }, { objective: '' }, { effort: 'TBD' }]) {
      expect(assignmentFrom({ ...form, ...bad }).ok).toBe(false);
    }
  });

  it('cleans the printed name and the file name', () => {
    expect(certificateName('  Ana \n\u202e  Lima ')).toBe('Ana Lima');
    expect(certificateName('x'.repeat(90))).toHaveLength(60);
    expect(certificateFileName('Ana Lima')).toBe('dssg-certificate-ana-lima.png');
    expect(certificateFileName('../..')).toBe('dssg-certificate-volunteer.png');
  });

  it('dates completion 48 hours after the start, in New York', () => {
    expect(certificateDate(missionEnd(new Date('2027-01-08T23:00:00Z')))).toBe('January 10, 2027');
  });
});
