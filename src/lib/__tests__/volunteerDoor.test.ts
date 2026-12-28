import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  admitSignIn,
  cameInAsVolunteer,
  forgetDoor,
  hasPasswordSignIn,
  readLoginIntent,
  rememberDoor,
  volunteersEnabled,
  TEST_HOST,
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
  it('is on for the official portal unless turned off', () => {
    expect(volunteersEnabled(undefined, 'portal.nyc-dssg.org')).toBe(true);
    expect(volunteersEnabled('false', 'portal.nyc-dssg.org')).toBe(false);
  });

  it('is off on any other host unless exactly "true"', () => {
    expect(volunteersEnabled(undefined, 'preview.example.com')).toBe(false);
    expect(volunteersEnabled('1', 'preview.example.com')).toBe(false);
    expect(volunteersEnabled('true', 'preview.example.com')).toBe(true);
  });

  it('is on for the test deployment unless turned off', () => {
    expect(volunteersEnabled(undefined, TEST_HOST)).toBe(true);
    expect(volunteersEnabled('', TEST_HOST)).toBe(true);
    expect(volunteersEnabled('false', TEST_HOST)).toBe(false);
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

describe('email and password sign-in', () => {
  it('is offered to nonprofits and volunteers, not the team tab', () => {
    expect(hasPasswordSignIn('nonprofit')).toBe(true);
    expect(hasPasswordSignIn('volunteer')).toBe(true);
    expect(hasPasswordSignIn('diplomat')).toBe(false);
  });
});
