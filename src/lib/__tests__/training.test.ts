import { describe, expect, it } from 'vitest';
import { trainingEnabled, trainingPreviewRole, trainingSections } from '../training';

const ids = (role: Parameters<typeof trainingSections>[0]) => trainingSections(role).map((s) => s.id);

describe('training sections', () => {
  it('gives a Fellow the teaching and squad tools', () => {
    expect(ids('fellow')).toEqual(expect.arrayContaining(['readings', 'videos', 'quiz', 'teach', 'checkins', 'squad']));
  });

  it('keeps Fellow-only tools away from an Associate', () => {
    const associate = ids('associate');
    expect(associate).not.toContain('teach');
    expect(associate).not.toContain('checkins');
    expect(associate).not.toContain('squad');
    expect(associate).toEqual(expect.arrayContaining(['readings', 'videos', 'quiz', 'submission', 'help']));
  });
});

describe('trainingEnabled', () => {
  it('is off unless the flag is exactly true', () => {
    expect(trainingEnabled(undefined)).toBe(false);
    expect(trainingEnabled('')).toBe(false);
    expect(trainingEnabled('1')).toBe(false);
    expect(trainingEnabled('true')).toBe(true);
  });
});

describe('trainingPreviewRole', () => {
  it('ignores the preview query outside development', () => {
    expect(trainingPreviewRole('?preview=fellow', false)).toBeNull();
  });

  it('reads a known role in development and rejects anything else', () => {
    expect(trainingPreviewRole('?preview=fellow', true)).toBe('fellow');
    expect(trainingPreviewRole('?preview=associate', true)).toBe('associate');
    expect(trainingPreviewRole('?preview=admin', true)).toBeNull();
  });
});
