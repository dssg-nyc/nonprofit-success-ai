import { describe, expect, it } from 'vitest';
import { fetchRoleWith } from '../role';

const reply = (data: { role: string } | null, error: unknown = null) => () =>
  Promise.resolve({ data, error });

describe('fetchRoleWith', () => {
  it('returns the role when the profile row is read', async () => {
    expect(await fetchRoleWith(reply({ role: 'admin' }))).toEqual({ status: 'ok', role: 'admin' });
    expect(await fetchRoleWith(reply({ role: 'client' }))).toEqual({ status: 'ok', role: 'client' });
  });

  it('reports a missing profile row as a known null role, not an error', async () => {
    expect(await fetchRoleWith(reply(null))).toEqual({ status: 'ok', role: null });
  });

  it('reports a query error as an error, never as a role', async () => {
    expect(await fetchRoleWith(reply(null, { message: 'permission denied' }))).toEqual({ status: 'error' });
    expect(await fetchRoleWith(reply({ role: 'admin' }, { message: 'boom' }))).toEqual({ status: 'error' });
  });

  it('reports a thrown network failure as an error', async () => {
    expect(await fetchRoleWith(() => Promise.reject(new TypeError('Failed to fetch')))).toEqual({ status: 'error' });
  });

  it('fails closed on an unrecognised role value', async () => {
    expect(await fetchRoleWith(reply({ role: 'superuser' }))).toEqual({ status: 'ok', role: null });
  });
});
