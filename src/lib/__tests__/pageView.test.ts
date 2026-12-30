import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { KEPT_PARAMS, ROUTES, UNKNOWN_PATH, pageViewPath, scrubPageViewEvent } from '../pageView';

const UUID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('pageViewPath', () => {
  it.each([
    ['/', '/'],
    ['/login', '/login'],
    ['/dashboard/', '/dashboard'],
    ['/journey', '/journey'],
    ['/learn/lessons', '/learn/lessons'],
    ['/training', '/training'],
    ['/admin', '/admin'],
  ])('reports %s as %s', (pathname, expected) => {
    expect(pageViewPath(pathname)).toBe(expected);
  });

  it.each([
    [`/business/${UUID}`, '/business/:id'],
    ['/business/42', '/business/:id'],
    ['/join/K7QX-2M9P', '/join/:code'],
    ['/join/abc123', '/join/:code'],
    [`/architect/assess/${UUID}`, '/architect/assess/:intakeId'],
    [`/architect/plan/${UUID}`, '/architect/plan/:intakeId'],
  ])('hides the id or code in %s', (pathname, expected) => {
    expect(pageViewPath(pathname)).toBe(expected);
  });

  it.each([
    ['/journey/discovery-call', '/journey/discovery-call'],
    ['/learn/grant-writing/first-draft', '/learn/grant-writing/first-draft'],
    ['/learn/certificate/grant-writing', '/learn/certificate/grant-writing'],
    ['/admin/journeys', '/admin/journeys'],
    ['/learn/grant-writing/read-a-990-or-rfp', '/learn/grant-writing/read-a-990-or-rfp'],
    ['/training/homework', '/training/homework'],
  ])('keeps the name of a screen, lesson or tab in %s', (pathname, expected) => {
    expect(pageViewPath(pathname)).toBe(expected);
  });

  it('prefers a literal route to a parameter that would also match', () => {
    expect(pageViewPath('/journey/brief')).toBe('/journey/brief');
    expect(pageViewPath('/training/join')).toBe('/training/join');
  });

  it('does not report a kept parameter that is not a name we wrote', () => {
    expect(pageViewPath(`/journey/${UUID}`)).toBe('/journey/:stepSlug');
    expect(pageViewPath('/learn/someone@example.org/intro')).toBe('/learn/:trackId/intro');
    expect(pageViewPath('/admin/Jane%20Doe')).toBe('/admin/:section');
    expect(pageViewPath(`/journey/${'a'.repeat(49)}`)).toBe('/journey/:stepSlug');
    // An id without its dashes, a row number, and an invite code typed into the wrong place.
    expect(pageViewPath('/journey/3f2b8c1e9a4d4e6f8b7a1c2d3e4f5a6b')).toBe('/journey/:stepSlug');
    expect(pageViewPath('/admin/42')).toBe('/admin/:section');
    expect(pageViewPath('/training/k7qx-2m9p')).toBe('/training/:section');
    expect(pageViewPath('/learn/certificate/abc123')).toBe('/learn/certificate/:trackId');
    expect(pageViewPath('/journey/-')).toBe('/journey/:stepSlug');
  });

  it('reports an address that matches no route as unknown, never as typed', () => {
    expect(pageViewPath('/nowhere')).toBe(UNKNOWN_PATH);
    expect(pageViewPath(`/business/${UUID}/extra`)).toBe(UNKNOWN_PATH);
    expect(pageViewPath('/learn/a/b/c')).toBe(UNKNOWN_PATH);
  });

  it('never keeps an id or an invite code', () => {
    for (const name of ['id', 'code', 'intakeId']) expect(KEPT_PARAMS.has(name)).toBe(false);
  });
});

describe('scrubPageViewEvent', () => {
  it('drops the query string and the fragment, which can hold a sign-in token', () => {
    const event = {
      type: 'pageview' as const,
      url: `https://portal.example.org/reset-password?code=secret#access_token=secret&type=recovery`,
    };
    expect(scrubPageViewEvent(event)).toEqual({ type: 'pageview', url: 'https://portal.example.org/reset-password' });
  });

  it('rewrites the path and leaves the rest of the event alone', () => {
    const event = { type: 'event' as const, url: `https://portal.example.org/business/${UUID}?tab=notes`, extra: 1 };
    expect(scrubPageViewEvent(event)).toEqual({
      type: 'event',
      url: 'https://portal.example.org/business/:id',
      extra: 1,
    });
  });

  it('drops an event whose address cannot be read', () => {
    expect(scrubPageViewEvent({ type: 'pageview' as const, url: 'not a url' })).toBeNull();
  });
});

describe('ROUTES', () => {
  // A route added to App.tsx and not here would be reported as unknown. This keeps the list honest.
  it('lists every route in App.tsx', () => {
    const app = readFileSync(fileURLToPath(new URL('../../app/App.tsx', import.meta.url)), 'utf8');
    const declared = [...app.matchAll(/\bpath="([^"]+)"/g)].map((found) => found[1]).filter((path) => path !== '*');
    expect(declared.length).toBeGreaterThan(20);
    expect([...declared].sort()).toEqual([...ROUTES].sort());
  });
});
