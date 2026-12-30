/**
 * What a page view is allowed to say about where the visitor is (#145).
 *
 * The analytics script would send `location.href` as it stands. Some of our addresses carry
 * a business id, an intake id or an invite code, the sign-in redirect carries a token in the
 * fragment, and the query string can hold anything. None of that may leave the browser, so
 * every event's address is rewritten here first: the route pattern, no query, no fragment.
 *
 * A parameter is replaced by its name unless it is listed in `KEPT_PARAMS`, so a new route
 * hides its parameter until someone decides otherwise. An address that matches no route is
 * reported as `UNKNOWN_PATH`. `pageView.test.ts` fails when `App.tsx` gains a route that is
 * not in `ROUTES`.
 */

/** Every `<Route path>` in `src/app/App.tsx`, except the catch-all. */
export const ROUTES = [
  '/',
  '/login',
  '/mission-preview',
  '/reset-password',
  '/dashboard',
  '/journey',
  '/journey/brief',
  '/journey/:stepSlug',
  '/training/join',
  '/training/:section?',
  '/volunteer',
  '/join/:code',
  '/learn',
  '/learn/lessons',
  '/learn/impact',
  '/learn/templates',
  '/learn/certificate/:trackId',
  '/learn/:trackId/:lessonId',
  '/onboarding',
  '/business/:id',
  '/apply',
  '/admin/:section?',
  '/scout/review',
  '/scout/decisions',
  '/projects',
  '/architect/assess/:intakeId',
  '/architect/plan/:intakeId',
] as const;

/**
 * Parameters whose value is reported: names of screens, lessons and tabs that we wrote. An id
 * or an invite code is never added here.
 */
export const KEPT_PARAMS: ReadonlySet<string> = new Set(['stepSlug', 'section', 'trackId', 'lessonId']);

export const UNKNOWN_PATH = '/(unknown)';

/**
 * A name we wrote is words joined by dashes, with at most a short number among them
 * (`grant-writing`, `read-a-990-or-rfp`). A part that mixes letters and digits is how an id
 * or an invite code looks (`3f2b8c1e`, `k7qx-2m9p`), so a kept parameter holding one is
 * replaced by its name like any other.
 */
const WORD = /^[a-z]{1,20}$/;
const SHORT_NUMBER = /^[0-9]{1,4}$/;
const MAX_NAME_LENGTH = 48;

function isWrittenName(value: string): boolean {
  if (value.length > MAX_NAME_LENGTH) return false;
  const parts = value.split('-');
  return parts.every((part) => WORD.test(part) || SHORT_NUMBER.test(part)) && parts.some((part) => WORD.test(part));
}

const segmentsOf = (path: string) => path.split('/').filter(Boolean);

const reportable = (name: string, value: string) =>
  KEPT_PARAMS.has(name) && isWrittenName(value) ? value : `:${name}`;

/** The route's reportable form for these segments, and how many of them matched literally. */
function match(route: string, actual: string[]): { path: string; literals: number } | null {
  const pattern = segmentsOf(route);
  const required = pattern.filter((segment) => !segment.endsWith('?')).length;
  if (actual.length < required || actual.length > pattern.length) return null;

  const out: string[] = [];
  let literals = 0;
  for (const [index, value] of actual.entries()) {
    const segment = pattern[index];
    if (segment.startsWith(':')) {
      out.push(reportable(segment.slice(1).replace(/\?$/, ''), value));
    } else if (segment === value) {
      out.push(value);
      literals += 1;
    } else {
      return null;
    }
  }
  return { path: `/${out.join('/')}`, literals };
}

/** The path a page view reports for this pathname. Never contains an id or an invite code. */
export function pageViewPath(pathname: string): string {
  const actual = segmentsOf(pathname);
  let best: { path: string; literals: number } | null = null;
  for (const route of ROUTES) {
    const found = match(route, actual);
    // `/journey/brief` is both a route and a value of `/journey/:stepSlug`: the literal wins.
    if (found && (!best || found.literals > best.literals)) best = found;
  }
  return best?.path ?? UNKNOWN_PATH;
}

/**
 * The analytics script's `beforeSend`. Returns the event with its address reduced to origin
 * plus reportable path, or null, which drops the event, when the address cannot be read.
 */
export function scrubPageViewEvent<T extends { url: string }>(event: T): T | null {
  try {
    const url = new URL(event.url);
    return { ...event, url: `${url.origin}${pageViewPath(url.pathname)}` };
  } catch {
    return null;
  }
}
