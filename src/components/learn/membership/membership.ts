/**
 * Lesson membership (#82): lessons are "Available with membership", paid on Givebutter.
 * Pure helpers, tested in __tests__/membership.test.ts.
 */

export interface MembershipRow {
  status: string;
  expires_at: string | null;
}

/** Active, and not past its expiry (no expiry = open-ended). */
export function isActiveMembership(row: MembershipRow | null | undefined, now: Date = new Date()): boolean {
  if (!row || row.status !== 'active') return false;
  if (!row.expires_at) return true;
  const t = Date.parse(row.expires_at);
  return Number.isFinite(t) && t > now.getTime();
}

/**
 * The Givebutter membership URL, or null. Only https pages on givebutter.com (or a
 * subdomain) are embedded, so a mistyped env var cannot frame another site.
 */
export function givebutterUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (host !== 'givebutter.com' && !host.endsWith('.givebutter.com')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
