/**
 * Workshop calendar and office-hours booking links for /learn (#82).
 *
 * Both are Google Calendar URLs set as public build config. They are public by design: a
 * calendar shared for embedding and an appointment-schedule booking page. Each is accepted
 * only from Google's own hosts, so a mistyped or hostile value cannot load another site
 * into the portal's iframe or send members elsewhere. Anything else reads as "not set up".
 */

const EMBED_HOSTS = new Set(['calendar.google.com']);
const BOOKING_HOSTS = new Set(['calendar.google.com', 'calendar.app.google']);

function parseHttps(raw: string | undefined): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/** A Google Calendar embed URL (`https://calendar.google.com/calendar/embed?src=…`), or null. */
export function workshopsEmbedUrl(raw: string | undefined): string | null {
  const url = parseHttps(raw);
  if (!url || !EMBED_HOSTS.has(url.hostname) || !url.pathname.startsWith('/calendar/embed')) return null;
  return url.toString();
}

/** A Google Calendar appointment-schedule booking link, or null. */
export function officeHoursBookingUrl(raw: string | undefined): string | null {
  const url = parseHttps(raw);
  if (!url || !BOOKING_HOSTS.has(url.hostname)) return null;
  if (url.hostname === 'calendar.google.com' && !url.pathname.startsWith('/calendar/appointments')) return null;
  return url.toString();
}
