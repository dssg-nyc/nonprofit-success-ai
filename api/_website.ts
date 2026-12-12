import { lookup as dnsLookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import type { WebsiteLookup } from '../src/types/index.js';
import { errorName, log } from '../src/observability/log.js';

/**
 * Reads an applicant's mission from their own website (#84), so the Apply form need not
 * ask "what does your organization do?".
 *
 * What it returns is text the page itself says, never a guess: a block that talks about
 * the mission ("Our mission is…"), else the page's own description meta tag, from the
 * homepage and then the About page. Nothing found is `not_found` with no text.
 *
 * The address is the applicant's, so this is a server-side request to a URL a stranger
 * chose. Before every request, redirects included, the host must resolve only to public
 * addresses (no loopback, private, link-local, metadata or other reserved ranges), on
 * the default port, over http(s). Each request has a short timeout and a size cap, and the whole read stops at 8 s. The
 * check and the connection resolve DNS separately, so a host that changes its answer in
 * between (DNS rebinding) could still reach a private address; the Vercel function has
 * no private network of its own, so that residual is accepted and written down here.
 *
 * The text is a third party's: the route files it for the reviewer and the Salesforce
 * Lead, and never hands it to a model. Logs carry a status only, never the address.
 */

export interface WebsiteMission {
  status: WebsiteLookup;
  /** The page's words, trimmed to at most 1000 characters. Null unless `found`. */
  mission: string | null;
  /** The page the text came from. Null unless `found`. */
  sourceUrl: string | null;
}

export interface WebsiteDeps {
  fetch: typeof fetch;
  /** All addresses a host resolves to. */
  resolve: (host: string) => Promise<string[]>;
}

const defaultDeps: WebsiteDeps = {
  fetch: (...args) => fetch(...args),
  resolve: async (host) => (await dnsLookup(host, { all: true, verbatim: true })).map((a) => a.address),
};

const TIMEOUT_MS = 5000;
/** The whole read, every page and redirect together: the intake route has 30 s in all. */
const TOTAL_MS = 8000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const MAX_MISSION = 1000;
const MIN_MISSION = 40;
/** Generic on purpose: it names the portal, not the person who applied. */
const USER_AGENT = 'Mozilla/5.0 (compatible; DSSG-Portal-Intake/1.0)';
const ABOUT_PATHS = ['/about', '/about-us', '/mission', '/who-we-are'];

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) blocked.addSubnet(net, prefix, 'ipv6');

/** True only for a globally routable address. IPv4-mapped IPv6 is judged as its IPv4. */
export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  const ip = mapped ? mapped[1] : address;
  const family = isIP(ip);
  if (family === 4) return !blocked.check(ip, 'ipv4');
  if (family === 6) return !blocked.check(ip, 'ipv6');
  return false;
}

/** The URL if it may be requested: http(s), default port, no credentials, a public host. */
async function vet(raw: string, deps: WebsiteDeps): Promise<URL | null> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.port !== '' || url.username || url.password) return null;
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || /\.(localhost|local|internal|home\.arpa)$/.test(host)) return null;
  if (isIP(host)) return isPublicAddress(host) ? url : null;
  if (!host.includes('.')) return null;
  let addresses: string[];
  try {
    addresses = await deps.resolve(host);
  } catch {
    return null;
  }
  return addresses.length > 0 && addresses.every(isPublicAddress) ? url : null;
}

type Fetched = { ok: true; html: string; url: string } | { ok: false; reason: 'blocked' | 'unavailable' };

/** GET one page as HTML, following at most three redirects, each one vetted again. */
async function fetchPage(start: string, deps: WebsiteDeps, deadline: AbortSignal): Promise<Fetched> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (deadline.aborted) return { ok: false, reason: 'unavailable' };
    const url = await vet(current, deps);
    if (!url) return { ok: false, reason: 'blocked' };
    let res: Response;
    try {
      res = await deps.fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), deadline]),
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml' },
      });
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location');
      await res.body?.cancel();
      if (!next) return { ok: false, reason: 'unavailable' };
      current = new URL(next, url).toString();
      continue;
    }
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !/text\/html|application\/xhtml/i.test(type)) {
      await res.body?.cancel();
      return { ok: false, reason: 'unavailable' };
    }
    const html = await readCapped(res, deadline);
    return html === null ? { ok: false, reason: 'unavailable' } : { ok: true, html, url: url.toString() };
  }
  return { ok: false, reason: 'unavailable' };
}

/** The body as text, cut at MAX_BYTES; null if the stream fails. */
async function readCapped(res: Response, deadline: AbortSignal): Promise<string | null> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < MAX_BYTES) {
      if (deadline.aborted) return null;
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } catch {
    return null;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const bytes = new Uint8Array(Math.min(total, MAX_BYTES));
  let offset = 0;
  for (const c of chunks) {
    const room = bytes.length - offset;
    if (room <= 0) break;
    bytes.set(c.subarray(0, room), offset);
    offset += Math.min(c.byteLength, room);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…' };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

const clean = (s: string) => decode(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** At most MAX_MISSION characters, cut at a sentence end where one is near. */
function trimMission(text: string): string {
  if (text.length <= MAX_MISSION) return text;
  const cut = text.slice(0, MAX_MISSION);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > MAX_MISSION / 2 ? cut.slice(0, end + 1) : `${cut.slice(0, MAX_MISSION - 1).trimEnd()}…`;
}

function metaContent(html: string, key: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = /\b(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (name !== key) continue;
    const content = /\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i.exec(tag);
    const text = clean(content?.[1] ?? content?.[2] ?? '');
    if (text) return text;
  }
  return null;
}

/**
 * What a page says about its mission, or null. Pure, so the rules are tested directly:
 * the first text block that mentions "mission" (a short "Our Mission" heading takes the
 * block after it), else the page's description, if it is a sentence or more.
 */
export function extractMission(html: string): { text: string; kind: 'mission' | 'description' } | null {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|iframe|nav|footer|form)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const blocks = body
    .split(/<\/?(?:p|div|li|h[1-6]|section|article|header|main|blockquote|td|br)\b[^>]*>/i)
    .map(clean)
    .filter(Boolean);
  for (let i = 0; i < blocks.length; i++) {
    if (!/\bmission\b/i.test(blocks[i])) continue;
    if (blocks[i].length >= MIN_MISSION) return { text: trimMission(blocks[i]), kind: 'mission' };
    const next = blocks[i + 1];
    if (blocks[i].length <= 40 && next && next.length >= MIN_MISSION) return { text: trimMission(next), kind: 'mission' };
  }
  const description = metaContent(html, 'description') ?? metaContent(html, 'og:description');
  return description && description.length >= MIN_MISSION ? { text: trimMission(description), kind: 'description' } : null;
}

/**
 * The applicant's mission from their website. The homepage first; when it has no
 * mission block, the usual About pages, preferring a mission block found there over
 * the homepage's description. Never throws.
 */
export async function readWebsiteMission(website: string, deps: WebsiteDeps = defaultDeps): Promise<WebsiteMission> {
  const none = (status: WebsiteLookup): WebsiteMission => ({ status, mission: null, sourceUrl: null });
  const deadline = AbortSignal.timeout(TOTAL_MS);
  try {
    const home = await fetchPage(website, deps, deadline);
    if (!home.ok) {
      log('warn', 'route_failure', { step: 'website_lookup', code: home.reason });
      return none(home.reason);
    }
    const homeFound = extractMission(home.html);
    if (homeFound?.kind === 'mission') return found(homeFound.text, home.url);
    for (const path of ABOUT_PATHS) {
      if (deadline.aborted) break;
      const page = await fetchPage(new URL(path, home.url).toString(), deps, deadline);
      if (!page.ok) continue;
      const about = extractMission(page.html);
      if (about?.kind === 'mission') return found(about.text, page.url);
    }
    if (homeFound) return found(homeFound.text, home.url);
    log('warn', 'route_failure', { step: 'website_lookup', code: 'not_found' });
    return none('not_found');
  } catch (err) {
    log('error', 'route_failure', { step: 'website_lookup', errorName: errorName(err) });
    return none('unavailable');
  }
}

function found(mission: string, sourceUrl: string): WebsiteMission {
  return { status: 'found', mission, sourceUrl };
}
