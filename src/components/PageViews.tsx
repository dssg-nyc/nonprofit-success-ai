import { Analytics } from '@vercel/analytics/react';

import { scrubPageViewEvent } from '../lib/pageView';

/**
 * Cookieless page views (#145), through Vercel Web Analytics. Renders nothing. The script
 * follows route changes by itself; `scrubPageViewEvent` rewrites every address before it is
 * sent, so no id, invite code, query string or sign-in token leaves the browser. No user id,
 * email or role is attached: this component is given none.
 *
 * Two things outside this file keep that true. The script also sends the site a visitor came
 * from, which the browser trims to an origin unless a `Referrer-Policy` header loosens it: do
 * not add `unsafe-url`. And a Content-Security-Policy, if one is ever added, has to allow
 * `/_vercel/insights/`.
 *
 * Built sites only (preview and production). `npm run dev` and the tests load nothing.
 * Nothing is collected until Web Analytics is switched on for the project in Vercel.
 */
export function PageViews() {
  if (!import.meta.env.PROD) return null;
  return <Analytics mode="production" beforeSend={scrubPageViewEvent} />;
}
