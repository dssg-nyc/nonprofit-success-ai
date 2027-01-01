import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { feedbackMonth, feedbackRole, isLearner, markShown, shownThisMonth } from '../feedback';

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
    expect(feedbackRole('client', false, null)).toBe('nonprofit');
    expect(feedbackRole('client', true, null)).toBe('volunteer');
    expect(feedbackRole('admin', false, null)).toBe('diplomat');
    expect(feedbackRole('admin', true, null)).toBe('volunteer');
  });

  it('files active learners as Data Diplomats, whichever door they used', () => {
    for (const training of ['fellow', 'associate']) {
      expect(feedbackRole('client', false, training)).toBe('diplomat');
      expect(feedbackRole('client', true, training)).toBe('diplomat');
      expect(isLearner('client', training)).toBe(true);
      expect(isLearner('admin', training)).toBe(false);
    }
  });

  it('never files a former learner or a failed lookup as a nonprofit', () => {
    for (const training of ['ended', 'unknown']) {
      expect(feedbackRole('client', false, training)).toBeNull();
      expect(feedbackRole('admin', false, training)).toBe('diplomat');
      expect(isLearner('client', training)).toBe(false);
    }
    expect(feedbackRole(null, false, null)).toBeNull();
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
