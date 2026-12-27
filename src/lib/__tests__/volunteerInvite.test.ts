import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearInvite, inviteUrl, isInviteCode, pendingInvite, rememberInvite, teamError } from '../volunteerInvite';

const code = '2f1c9a10-7b3e-4c55-9d21-0a6f4e8b1c33';

beforeEach(() => {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('invite link', () => {
  it('points at /join on the same site', () => {
    expect(inviteUrl('https://example.org', code)).toBe(`https://example.org/join/${code}`);
  });

  it('only remembers something shaped like a code', () => {
    rememberInvite('../dashboard');
    expect(pendingInvite()).toBeNull();
    expect(isInviteCode(undefined)).toBe(false);
    rememberInvite(code);
    expect(pendingInvite()).toBe(code);
    clearInvite();
    expect(pendingInvite()).toBeNull();
  });
});

describe('teamError', () => {
  it('keeps the invite only when a later try could work', () => {
    expect(teamError({ message: 'team_full' }).final).toBe(true);
    expect(teamError({ message: 'invite_not_found' }).final).toBe(true);
    expect(teamError({ code: 'PGRST202' })).toMatchObject({ final: false });
    expect(teamError({ message: 'fetch failed' }).final).toBe(false);
  });
});
