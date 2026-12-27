import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { feedbackMonth, feedbackRole, markShown, shownThisMonth } from '../feedback';

beforeEach(() => {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('monthly feedback', () => {
  it('files each person under one of the three roles', () => {
    expect(feedbackRole(false, false)).toBe('nonprofit');
    expect(feedbackRole(true, false)).toBe('diplomat');
    expect(feedbackRole(true, true)).toBe('volunteer');
  });

  it('counts months in New York time', () => {
    expect(feedbackMonth(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-01');
    expect(feedbackMonth(new Date('2027-01-01T06:00:00Z'))).toBe('2027-01-01');
  });

  it('is shown once per person per month in a browser', () => {
    expect(shownThisMonth('u1', '2027-01-01')).toBe(false);
    markShown('u1', '2027-01-01');
    expect(shownThisMonth('u1', '2027-01-01')).toBe(true);
    expect(shownThisMonth('u2', '2027-01-01')).toBe(false);
    expect(shownThisMonth('u1', '2027-02-01')).toBe(false);
  });
});
