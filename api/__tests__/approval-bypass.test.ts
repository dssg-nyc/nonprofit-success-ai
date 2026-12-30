import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * No server route can skip a human approval (#137).
 *
 * The database is what enforces it, and the pgTAP suite proves that: `authenticated` holds
 * no INSERT or UPDATE on `approvals`, and `decide_approval()` is admin-only (0018_hardening,
 * `rpcs.test.sql`, `spine.test.sql`). These checks pin the other half: nothing under `api/`
 * holds a way to decide an approval or to write one directly, so a new route cannot add
 * one without failing here. A decision is made by a signed-in staff member calling
 * `decide_approval()` from the browser, as themselves.
 */

const API_DIR = new URL('../', import.meta.url);

const sources: Array<{ path: string; text: string }> = readdirSync(API_DIR, { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.ts') && !path.includes('__tests__'))
  .map((path) => ({ path, text: readFileSync(new URL(path, API_DIR), 'utf8') }));

const source = (path: string): string => {
  const found = sources.find((s) => s.path === path);
  if (!found) throw new Error(`approval-bypass: ${path} not found under api/`);
  return found.text;
};

/** Every database function an `api/` file calls. */
const rpcCalls = (text: string): string[] =>
  [...text.matchAll(/\.rpc\(\s*['"]([a-z_]+)['"]/g)].map((m) => m[1]);

/** The functions that open a PENDING approval beside a draft, or record a staff action as the caller. */
const KNOWN_RPCS = new Set([
  'check_model_budget',
  'claim_idempotency_key',
  'release_idempotency_key',
  'submit_scout_intake_keyed',
  'scout_intake_by_key',
  'upsert_applicant',
  'upsert_lead',
  'submit_architect_draft',
  'submit_chronicle_draft',
  'submit_envoy_draft',
  'transition_engagement',
  'approve_scout_intake',
]);

describe('no route can skip a human approval (#137)', () => {
  it('reads the api sources', () => {
    expect(sources.length).toBeGreaterThan(12);
  });

  it('no api file decides an approval', () => {
    const deciders = sources.filter((s) => s.text.includes('decide_approval')).map((s) => s.path);
    expect(deciders).toEqual([]);
  });

  it('no api file writes a table directly: every write is a named database function', () => {
    const writers = sources
      .filter((s) => /\.from\(\s*['"][^'"]+['"]\s*\)[\s\S]{0,200}?\.(insert|update|upsert|delete)\(/.test(s.text))
      .map((s) => s.path);
    expect(writers).toEqual([]);
  });

  it('calls only the functions listed here, so a new write path is a reviewed change', () => {
    const called = new Set(sources.flatMap((s) => rpcCalls(s.text)));
    expect([...called].filter((name) => !KNOWN_RPCS.has(name))).toEqual([]);
  });

  it('the Lead poll has no path to the portal database at all', () => {
    const poll = source('scout-poll.ts');
    expect(poll).not.toMatch(/supabase|\.rpc\(|\.from\(|_auth\.js|_intakeWriter\.js/i);
    // What it does hold: a list and a write of five Scout fields on the Lead, for staff to review in Salesforce.
    expect(poll).toMatch(/listUnroutedLeads/);
    expect(poll).toMatch(/writeScoutRouting/);
  });
});
