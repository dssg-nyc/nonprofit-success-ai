import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  admitSignIn,
  cameInAsVolunteer,
  forgetDoor,
  readLoginIntent,
  rememberDoor,
  volunteersEnabled,
  writeLoginIntent,
} from '../loginIntent';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

describe('volunteers flag', () => {
  it('is off unless exactly "true"', () => {
    expect(volunteersEnabled(undefined)).toBe(false);
    expect(volunteersEnabled('1')).toBe(false);
    expect(volunteersEnabled('true')).toBe(true);
  });
});

describe('volunteer door', () => {
  it('carries the tab across the redirect and admits any account', () => {
    writeLoginIntent('volunteer');
    expect(readLoginIntent()).toBe('volunteer');
    expect(admitSignIn('volunteer', 'client', 'someone@gmail.com')).toEqual({ allowed: true });
  });

  it('survives a reload, for that account only', () => {
    rememberDoor('u1', 'volunteer');
    rememberDoor('u1', null);
    expect(cameInAsVolunteer('u1')).toBe(true);
    expect(cameInAsVolunteer('u2')).toBe(false);
  });

  it('is dropped by another tab or by logging out', () => {
    rememberDoor('u1', 'volunteer');
    rememberDoor('u1', 'nonprofit');
    expect(cameInAsVolunteer('u1')).toBe(false);
    rememberDoor('u1', 'volunteer');
    forgetDoor();
    expect(cameInAsVolunteer('u1')).toBe(false);
  });
});
