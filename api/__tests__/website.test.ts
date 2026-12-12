import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { extractMission, isPublicAddress, readWebsiteMission, type WebsiteDeps } from '../_website';

const html = (body: string, head = '') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const page = (body: string, init: ResponseInit = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });

/** A fake web: pages by URL, hosts by name. Anything unlisted is a 404 / NXDOMAIN. */
function web(pages: Record<string, () => Response>, hosts: Record<string, string[]> = {}) {
  const requested: string[] = [];
  const deps: WebsiteDeps = {
    fetch: (async (input: string | URL) => {
      const url = String(input);
      requested.push(url);
      const make = pages[url];
      return make ? make() : new Response('missing', { status: 404, headers: { 'content-type': 'text/html' } });
    }) as typeof fetch,
    resolve: async (host) => {
      const found = hosts[host] ?? (host.endsWith('.org') ? ['93.184.216.34'] : undefined);
      if (!found) throw new Error('ENOTFOUND');
      return found;
    },
  };
  return { deps, requested };
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('isPublicAddress', () => {
  it('refuses loopback, private, link-local, metadata, CGNAT and reserved ranges', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
  });
  it('accepts public v4 and v6, and refuses what is not an address', () => {
    expect(isPublicAddress('93.184.216.34')).toBe(true);
    expect(isPublicAddress('2606:2800:220:1:248:1893:25c8:1946')).toBe(true);
    expect(isPublicAddress('::ffff:93.184.216.34')).toBe(true);
    expect(isPublicAddress('example.org')).toBe(false);
  });
});

describe('extractMission', () => {
  it('takes the first block that states the mission', () => {
    const got = extractMission(html('<h1>Welcome</h1><p>Our mission is to teach every adult in the Bronx to read and write with confidence.</p><p>Donate</p>'));
    expect(got).toEqual({ kind: 'mission', text: 'Our mission is to teach every adult in the Bronx to read and write with confidence.' });
  });

  it('after a short "Our Mission" heading, takes the paragraph under it', () => {
    const got = extractMission(html('<h2>Our Mission</h2><p>We connect South Bronx families with fresh food, nutrition classes and benefits help.</p>'));
    expect(got?.text).toBe('We connect South Bronx families with fresh food, nutrition classes and benefits help.');
  });

  it('ignores scripts, styles, nav and footers, and decodes entities', () => {
    const got = extractMission(
      html(
        '<nav>Our mission menu</nav><script>var mission = "steal cookies and other things from people"</script>' +
          '<p>Our mission &amp; vision: housing for every New Yorker&#8217;s family, without exception.</p><footer>mission footer text that is long enough</footer>',
      ),
    );
    expect(got?.text).toBe('Our mission & vision: housing for every New Yorker’s family, without exception.');
  });

  it('falls back to the meta description, then og:description, when no block names the mission', () => {
    expect(extractMission(html('<p>Hello</p>', '<meta name="description" content="A Harlem arts nonprofit running free classes for young artists.">'))).toEqual({
      kind: 'description',
      text: 'A Harlem arts nonprofit running free classes for young artists.',
    });
    expect(extractMission(html('', `<meta property='og:description' content='Legal help for immigrant workers in Queens and Brooklyn.'>`))?.kind).toBe('description');
  });

  it('finds nothing rather than guessing: no mission, no description, or text too short', () => {
    expect(extractMission(html('<p>Welcome to our site. Donate today.</p>'))).toBeNull();
    expect(extractMission(html('<p>Mission</p>', '<meta name="description" content="Home">'))).toBeNull();
  });

  it('cuts a long mission to 1000 characters at a sentence end', () => {
    const long = `Our mission is simple. ${'We serve the community every day. '.repeat(60)}`;
    const got = extractMission(html(`<p>${long}</p>`));
    expect(got!.text.length).toBeLessThanOrEqual(1000);
    expect(got!.text.endsWith('.')).toBe(true);
  });
});

describe('readWebsiteMission', () => {
  it('reads the mission from the homepage', async () => {
    const { deps, requested } = web({
      'https://literacy.org/': () => page(html('<p>Our mission is to teach every adult in the Bronx to read and write.</p>')),
    });
    expect(await readWebsiteMission('https://literacy.org', deps)).toEqual({
      status: 'found',
      mission: 'Our mission is to teach every adult in the Bronx to read and write.',
      sourceUrl: 'https://literacy.org/',
    });
    expect(requested).toEqual(['https://literacy.org/']);
  });

  it('prefers an About page mission over the homepage description', async () => {
    const { deps } = web({
      'https://food.org/': () => page(html('<p>Hi</p>', '<meta name="description" content="Food pantry and nutrition classes in the South Bronx.">')),
      'https://food.org/about-us': () => page(html('<h2>Mission</h2><p>We end hunger in the South Bronx through dignified food access.</p>')),
    });
    const got = await readWebsiteMission('https://food.org', deps);
    expect(got).toEqual({ status: 'found', mission: 'We end hunger in the South Bronx through dignified food access.', sourceUrl: 'https://food.org/about-us' });
  });

  it('uses the homepage description when no page states a mission', async () => {
    const { deps } = web({
      'https://arts.org/': () => page(html('', '<meta name="description" content="Free art classes for young people in Harlem since 1998.">')),
    });
    expect(await readWebsiteMission('https://arts.org', deps)).toMatchObject({ status: 'found', sourceUrl: 'https://arts.org/' });
  });

  it('not_found when the site says nothing usable', async () => {
    const { deps } = web({ 'https://quiet.org/': () => page(html('<p>Welcome</p>')) });
    expect(await readWebsiteMission('https://quiet.org', deps)).toEqual({ status: 'not_found', mission: null, sourceUrl: null });
  });

  it('blocks private hosts, IP literals, odd ports and credentials without making a request', async () => {
    const { deps, requested } = web({}, { 'intranet.example.com': ['10.0.0.5'], 'mixed.example.com': ['93.184.216.34', '127.0.0.1'] });
    for (const url of [
      'http://localhost/',
      'http://127.0.0.1/',
      'http://169.254.169.254/latest/meta-data/',
      'https://intranet.example.com/',
      'https://mixed.example.com/',
      'https://literacy.org:8443/',
      'https://user:pw@literacy.org/',
      'https://printer.local/',
      'https://nohost/',
    ]) {
      expect((await readWebsiteMission(url, deps)).status, url).toBe('blocked');
    }
    expect(requested).toEqual([]);
  });

  it('re-checks every redirect, and blocks one that points inside', async () => {
    const { deps, requested } = web({
      'https://hop.org/': () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/' } }),
    });
    expect((await readWebsiteMission('https://hop.org', deps)).status).toBe('blocked');
    expect(requested).toEqual(['https://hop.org/']);
  });

  it('follows a public redirect, and stops after three', async () => {
    const ok = web({
      'http://www.literacy.org/': () => new Response(null, { status: 301, headers: { location: 'https://literacy.org/' } }),
      'https://literacy.org/': () => page(html('<p>Our mission is adult literacy for every Bronx resident who wants it.</p>')),
    });
    expect(await readWebsiteMission('http://www.literacy.org', ok.deps)).toMatchObject({ status: 'found', sourceUrl: 'https://literacy.org/' });

    const loop = web({ 'https://loop.org/': () => new Response(null, { status: 302, headers: { location: '/' } }) });
    expect((await readWebsiteMission('https://loop.org', loop.deps)).status).toBe('unavailable');
    expect(loop.requested).toHaveLength(4);
  });

  it('unavailable for an error status, a non-HTML answer or a network failure, and never throws', async () => {
    const statuses = web({
      'https://down.org/': () => new Response('oops', { status: 500, headers: { 'content-type': 'text/html' } }),
      'https://pdf.org/': () => new Response('%PDF', { status: 200, headers: { 'content-type': 'application/pdf' } }),
    });
    expect((await readWebsiteMission('https://down.org', statuses.deps)).status).toBe('unavailable');
    expect((await readWebsiteMission('https://pdf.org', statuses.deps)).status).toBe('unavailable');
    const broken: WebsiteDeps = { fetch: (async () => { throw new TypeError('fetch failed'); }) as typeof fetch, resolve: async () => ['93.184.216.34'] };
    expect((await readWebsiteMission('https://gone.org', broken)).status).toBe('unavailable');
  });

  it('never logs the address', async () => {
    const { deps } = web({}, { 'secret-client.example.com': ['10.0.0.1'] });
    await readWebsiteMission('https://secret-client.example.com/', deps);
    const lines = [...(console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls].map((c) => String(c[0]));
    expect(lines.join('\n')).not.toContain('secret-client');
    expect(lines.join('\n')).toContain('website_lookup');
  });
});
