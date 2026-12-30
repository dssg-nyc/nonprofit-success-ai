# `api/` — Vercel Functions

The server side of the portal: eleven routes under `/api`, deployed as Vercel
serverless functions by filesystem convention (this is a Vite SPA, not Next.js).
Each `.ts` file without a leading underscore is a route; `_env.ts`, `_http.ts`,
`_auth.ts`, `_request.ts`, `_budget.ts`, `_engagement.ts`, `_propublica.ts`, `_scoutRegistry.ts`, `_salesforce.ts`, `_website.ts`, `_idempotency.ts` and `_intakeWriter.ts` are shared helpers. Tests live in
`__tests__/`: `*.test.ts` are unit tests (`npm test`), `*.int.test.ts` run against the
local Supabase stack (`make api-test`) — see Testing.

Conventions for writing a route are in `.claude/specs/stack/vercel-functions.md`.
This file explains what the routes *do* and how to operate them.

## Routes

| Route | Agent | Model call | Writes | Timeout |
|---|---|---|---|---|
| `GET /api/health` | — | no | — | 10s |
| `GET /api/keepalive` | — | no | nothing (anon read) | 10s |
| `GET /api/scout-poll` | Scout | yes, else heuristic | Scout's routing on the Salesforce Lead; one `agent_runs` row per model call; no portal row | 60s |
| `POST /api/route-intake` | Scout | yes, with fallback | `submit_scout_intake_keyed()` (service role) | 30s |
| `POST /api/architect-plan` | Architect | yes, with fallback | `submit_architect_draft()` | 30s |
| `POST /api/envoy-draft` | Envoy | yes, with fallback | `submit_envoy_draft()` | 30s |
| `POST /api/chronicle-draft` | Chronicle | yes, with fallback | `submit_chronicle_draft()` | 30s |
| `GET /api/pulse-health` | Pulse | no | nothing | 10s |
| `POST /api/volunteer-lead` | — | no | Salesforce Lead (Web-to-Lead) | 15s |
| `POST /api/engagement-transition` | — | no | `transition_engagement()` | 10s |
| `POST /api/scout-approve` | — | no | `approve_scout_intake()` | 10s |
| `GET /api/nonprofits/search` | — | no (ProPublica) | nothing | 10s |
| `GET /api/nonprofits/:ein` | — | no (ProPublica) | nothing | 10s |

Every route except `health`, `keepalive` and `scout-poll` requires `Authorization: Bearer <supabase access token>`.
`keepalive` is the Vercel Cron keep-alive (`vercel.json`, Mon and Thu 09:00 UTC) and requires `Authorization: Bearer $CRON_SECRET`; it asks for one `users` row as the anon role so the Supabase project does not pause (Postgres refuses the read, 42501, and that refusal counts as the database being alive), and answers `{ ok, agents }` where `agents` is `agent_alert_status()` (0020, read with the service role; `null` when it cannot be read). `.github/workflows/agent-alert.yml` calls it daily and raises an issue on an alert (#137).
`scout-poll` is the other cron route (`vercel.json`, daily 13:00 UTC, same `CRON_SECRET` bearer): it lists website applications in Salesforce that Scout has not routed (`listUnroutedLeads()`), routes at most five a run and writes the result to the Lead (`writeScoutRouting()`), where staff review it (#95). It needs `SALESFORCE_LOGIN_URL`, `SALESFORCE_CLIENT_ID` and `SALESFORCE_CLIENT_SECRET` (503 `salesforce_not_configured` without them) and never reads a Lead's name, email or phone. Not yet run against a real org.
Every response carries `x-request-id` (see Observability).

### What each route does

**`health`** — `{ ok, supabase }`. `supabase` is `ok`, `unreachable` (Auth's `/health`
did not answer 2xx within 3s) or `unconfigured` (no URL or anon key). `ok` is the
function running; the status is 503 unless Supabase is `ok`, so an uptime check sees the
dependency, not only the function. The body says nothing about the model key: the route
is unauthenticated, and whether a deployment can call a model is not a fact to hand to
anyone who asks. A deployment without one serves every route from the fallbacks and logs
`model_key_missing` on each call.

**`volunteer-lead`** — a friend who joined a team by invite link finishes the volunteer intake
(same fields as datadiplomats.org/volunteer) and it is filed as a Salesforce Lead, Lead Source
`Volunteer`. The email is the signed-in account's. No Salesforce credential: Web-to-Lead,
with Salesforce checking the reCAPTCHA, whose key must list the serving hostname. Web-to-Lead
answers 200 even when it discards a post, so `ok` means handed over, not saved.

**`route-intake`** — Scout, end to end. Takes the whole public form
(`ScoutIntakeRequest`), routes it — the model for bucket and rationale, else the
deterministic heuristic (`agents/scout/routing.ts`) with a flag the review queue shows —
and files the row through `submit_scout_intake()` (0007), the only writer of
`scout_intakes`. Since 0018 that function is `service_role`-only (anon and authenticated are revoked), so the route files through `_intakeWriter.ts`, which calls `submit_scout_intake_keyed()` (0019) under the body's required `idempotencyKey` and reads a filed intake back with `scout_intake_by_key()`; a retried or doubled submit answers from the row already filed. Without `SUPABASE_SERVICE_ROLE_KEY` the route answers `503 intake_unavailable`. The route checks the session's budget first, before the website read, the Salesforce writes or the model, and the whole chain runs under one 25 s deadline (`504 intake_timeout`; a model that has too little time left is skipped with the `deadline_exceeded` fallback flag). The browser never writes the row and never chooses the tier: the RPC
derives `hitl_tier` from the linked `agent_runs` row, which only the recorder's service
role can create, so `L2` is earned by a successful model run that is still High + Ready
and cannot be claimed by a client. A fallback-routed intake files as `L3`. The response
is the `ScoutResult` plus `intakeId` and `routingSource` (`ai` / `derived`), with the
tier the database filed, and the IRS registry lookup: before routing, the route looks the
org up in ProPublica (`_scoutRegistry.ts` over `_propublica.ts` — by the form's optional
`ein`, else by an exact-name search match) and files the reduced record and its status
(`registry`, `registryLookup`: `matched` / `not_found` / `ambiguous` / `unavailable`) on
the row (0007). The record feeds Scout as evidence only (tiebreak, flags, one rationale
sentence; never readiness or tier); a failed lookup is `unavailable` and the intake is
still filed. The org name and EIN never reach the logs. The contact never reaches the
row (NPS #28): before the lookup, `_salesforce.ts` upserts the applicant into Salesforce
(an unverified Account and its primary Contact, #52) and the row files only
`salesforce_account_id` / `salesforce_contact_id`. Today the other side is the local
stand-in (`supabase/migrations/reference/salesforce/`); where it is absent (any hosted project, until the
integration lands) the route answers `502 salesforce_unavailable` before any model call. Public visitors reach it with an anonymous Supabase session
(`src/lib/session.ts`, rate-limited per IP by Supabase Auth); without a token nothing
is filed and the form says so.

Since #84 the form asks DSSG's Google Form questions ("Request for Pro Bono Service &
Registration") and no longer asks for a mission. First the route reads the mission from
the applicant's website (`_website.ts`):
- It fetches the homepage, then the usual About pages.
- It takes a block that states the mission, else the page's description meta tag. It
  never invents text.
- Only public hosts on the default port are fetched, and every redirect is checked again.
- Each request times out after 5 s, the whole read stops at 8 s, and a page is capped at
  512 KB.
- It files the text with `mission_source` (`website`, or `none` with an empty mission),
  `mission_source_url` and `website_lookup` (`found` / `not_found` / `unavailable` /
  `blocked`).
- The website's text is never part of the routing input, so no model reads it.

Then `upsertLead` saves every answer, and the mission, on the applicant's Salesforce Lead
(field list: `docs/salesforce-lead-fields.md`). The row files `salesforce_lead_id`. A Lead
that cannot be saved is `502 salesforce_unavailable`, like the Contact.

Scout's routing input is unchanged. `agents/scout/intakeForm.ts` maps the form onto it:
- The need comes from the chosen deliverables.
- The problem is the project requirements.
- The systems are the references and resources.
- The scale is the people-served answer, else who the work impacts.

**`architect-plan`** — Architect. Reads the reviewed intake as the caller, scores the
assessment deterministically (`agents/architect/scoring.ts`), asks the model to enrich
the charter and 90-day plan, and saves the draft beside a pending L3 approval in one
RPC. If the model fails, the deterministic template is saved instead and the response
says `source: 'fallback'`. Replaying an `idempotencyKey` returns the original result
from the database without a second model call, and two concurrent requests on one key
make one model call: the key is claimed first (`_idempotency.ts`, `claim_idempotency_key()`, 0019), and the loser polls for the winner's stored row and replays it, or answers `409 draft_in_progress` once the wait (20 s) runs out.

**`envoy-draft`** / **`chronicle-draft`** — same shape as Architect: lookup as the
caller, staff-membership check, replay check, model call with local fallback, one RPC
that writes the draft and the L3 approval. The body carries only `engagementId` and
`idempotencyKey` (Envoy adds `occasion` and optional `concerns`); every fact the draft is
written from — org name, engagement status, charter title / objectives / success criteria /
cadence, event count — is read through RLS by `_engagement.ts`, never taken from the body,
so a caller cannot make a `not_ready` record read as `ready`. Model prose is capped in
the model-facing schemas (`agents/*/schema.ts`); an over-long answer is a parse-error
fallback. Chronicle additionally refuses a
`not_ready` record (saves nothing, answers 200 with null ids) and requires a
`membership`-stage engagement. Nothing is ever sent to a partner from here; the send
step (`send-communication`, D45) does not exist yet.

**`pulse-health`** — Pulse. Read-only. Reads the engagement and its latest event
through RLS and computes the health signal in code. No model, no `agent_runs` row.

**`engagement-transition`** — the only writer of lifecycle stage. Pre-checks the
structural guards in code (`src/lib/lifecycle.ts`) so the error names the problem,
then calls `transition_engagement()`, which is the authority and re-checks everything.

**`scout-approve`** — the Scout-approve command (lifecycle §4 row 1), the way a
business enters the pipeline. One call to `approve_scout_intake()` (0007): reviews a `pending` or `needs_info` intake as `approved` (or `edited` when a
different `finalBucket` is given), or takes one the review queue already approved;
creates the `businesses` row linked by `scout_intake_id` if absent — the one column the
0001_core trigger lets only a non-API role set, which is why the browser cannot do this;
then opens `initial_meeting` through `transition_engagement()` under the caller's
`idempotencyKey`, so the event, the audit row and replay come from the single writer of
stage. A declined (`redirected`) intake is refused (422 `guard_unmet` /
`intake_approved`) unless the caller sends `reopen: true`, which re-reviews it as
`approved`/`edited` and records `reopened: true` in the reply and the audit row; an
intake already in the pipeline under a new key is 422 `already_approved`. The business
is owned by the approving staff member until the partner has an account. The review
queue's "Approve" and "Change bucket & approve" buttons call this route
(`approveScoutIntake` in `src/lib/api.ts`, one `idempotencyKey` per click), as does
"Reopen & approve" on the Decisions page; "Needs more info" (`needs_info`, no
action or bucket) and "Decline" (`redirected`) stay direct admin updates of
`scout_intakes`, since neither enters the pipeline.

**`nonprofits/search`** / **`nonprofits/:ein`** — the ProPublica Nonprofit Explorer
proxy (D49, `_propublica.ts`). Both paths are one function, `nonprofits/[ein].ts`, which
hands the segment `search` to `nonprofits/_search.ts`: the Hobby plan allows twelve
functions per deployment and `nonprofits.test.ts` fails when a thirteenth is added (#137). Not an agent: no model, no `agent_runs`, no fallback.
Search takes `q`, `state`, `ntee`, `cCode` (at least one) and `page` (0–99, 25 per page)
and returns `NonprofitSummary[]`; the EIN route (9 digits, dashes allowed) adds IRS
master-file amounts, the latest filing with extracted numbers, the latest PDF-only
filing and filing counts. A known EIN with no filings is a 200 with `latestFiling:
null`; an unknown EIN is `404 not_found`. Upstream 5xx/429/timeout (5 s) is
`502 upstream_unavailable`; a renamed upstream field is `502 upstream_shape`. Hits are
browser-cached (`private, max-age=3600`), misses 300 s, errors `no-store`. Logs carry
route, step and upstream status, never the search text. Shapes:
`src/schemas/nonprofit.ts`; spec: `.claude/specs/platform/services/nonprofit-lookup.md`.

## Request lifecycle

Every handler follows the same ladder, in this order:

1. **Auth** (`_auth.ts`). The bearer token is verified against Supabase Auth
   (`auth.getUser`), not decoded locally, so a signed-out session is rejected. The
   result is a **user-scoped** Supabase client: anon key + the caller's token. Every
   query and RPC in a handler runs as that user, so RLS and `is_admin()` see the real
   actor. The one service-role client a handler holds is `_intakeWriter.ts`'s (see `route-intake`).
2. **Body** (`_http.ts`). `parseJsonBody` → 400 `invalid_json`. No route 503s on a
   missing model key any more: every agent route answers from its fallback.
3. **Validation**. Zod schema from `src/schemas/` → 400 `invalid_input`.
4. **Lookups as the caller.** A row the caller cannot see is the same 404 as a missing
   id. Staff-only routes then check `organization_members` so a partner is turned away
   before any model quota is spent (the RPC re-checks as the authority).
5. **Replay and claim.** If the `idempotencyKey` was seen, the original result is read back; otherwise the key is claimed (`withIdempotencyClaim`, `_idempotency.ts`) for the rest of the request. A claim that cannot be made lets the request run unclaimed, as before 0019.
6. **Budget** (`_budget.ts`), only when a model key is configured (`route-intake` checks it
   first, always). `check_model_budget()` counts the caller's calls this clock hour and,
   since 0018, the deployment's calls this UTC day against a global ceiling
   (`model_budget_settings`, `model_call_budget_global`); `MODEL_CALLS_PER_HOUR` can only
   lower the per-user cap set there. Over a limit the staff routes answer 429
   `model_budget_exceeded` with `Retry-After` and make no call. `route-intake` answers 429
   to a session past its own hourly limit; when the global ceiling is spent, or the budget
   cannot be checked, it still files the intake from the deterministic fallback (flag
   `model_budget_exceeded` / `model_budget_unavailable`, tier L3). 42501 (the database
   cannot identify the caller) is 401 `unauthorized`. Any other error **fails closed**:
   503 `budget_unavailable` with `Retry-After: 60` and no model call (logged as
   `route_failure`, step `budget`: `error` for a missing function, i.e. the migration is
   not applied, `warn` for a transient one). `MODEL_BUDGET_FAIL_OPEN=1` lets those calls
   through on a local stack without the migrations; it is ignored when
   `VERCEL_ENV=production`, and every call it lets through logs `budget_fail_open`.
7. **Model call** through `src/model/gateway.ts` (25s budget, one retry on 429,
   structured output, a per-agent input cap: over it the call is refused before the provider with `model_input_too_large`, 413, and a route falls back). Every route catches `GatewayError` and builds the fallback.
8. **One RPC** that writes the domain row, the approval and the audit event in a
   transaction. Postgres SQLSTATEs are mapped to HTTP in each route's
   `rpcErrorResponse`.

Every handler is wrapped by `handler()` in `_request.ts`, which assigns the request id,
runs the handler inside that log context, turns an uncaught throw into a logged 500
`internal_error` (never a stack trace in the body) and echoes `x-request-id`.

### Error codes

The body of every non-2xx is `{ error: <code> }`, nothing else. The SPA reads the code
to explain why it fell back and treats a non-2xx as "no result", never as data.

| Status | Codes |
|---|---|
| 400 | `invalid_json`, `invalid_input`, `invalid_draft`, `invalid_intake`, `invalid_transition` |
| 401 | `unauthorized` |
| 403 | `forbidden` |
| 404 | `intake_not_found`, `engagement_not_found`, `business_not_found`, `not_found` |
| 409 | `draft_superseded`, `draft_in_progress` (with `Retry-After`), `terminal_stage`, `conflict` |
| 422 | `intake_not_reviewed`, `membership_stage_required`, `stage_skipped`, `reason_required`, `guard_unmet` |
| 429 | `model_budget_exceeded` (with `Retry-After`), `model_rate_limited`, `model_quota_exhausted` |
| 500 | `internal_error` — an uncaught throw, logged with the request id |
| 502 | `model_call_failed`, `model_parse_error`, `draft_save_failed`, `intake_write_failed`, `salesforce_unavailable`, `transition_failed`, `*_lookup_failed` |
| 503 | `model_unavailable`, `budget_unavailable` (with `Retry-After`), `intake_unavailable`, `auth_not_configured`, `auth_unavailable`, `lookup_failed` |
| 504 | `model_timeout`, `intake_timeout` |

The model codes (`model_*`) are what the gateway raises; since every route falls back,
they reach the body only through `pulse-health`-style routes that have no fallback —
today none — and otherwise appear in the `model_call` log line and the fallback flag.

## Server-derived fields

A model can never set these; the handler stamps them after the call:

- `hitlTier` — Scout: computed by `deriveHitlTier()` for the recorded run, then
  re-derived inside `submit_scout_intake()` from that run (service-role written) — a
  caller cannot pass a tier at all. Architect, Envoy and Chronicle are fixed `L3` inside
  their RPC.
- Architect `maturity` (the rubric over the answers, against the reviewer's
  `final_bucket`), Chronicle `readiness`, Pulse's whole signal.
- Org, author, provenance (`agent_run_id`, `prompt_version`, `model`) — set inside the
  RPCs from the caller's identity and the gateway's run.

## Environment

Read only in `_env.ts` and the gateway. All server-only; none carries `VITE_`.

| Variable | Used by | Missing → |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | gateway (agents) | every agent route answers from its deterministic fallback; no budget check |
| `OPENAI_API_KEY` | gateway (eval judges only) | judges skip |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` (fall back to the `VITE_` names) | `_auth.ts` | every authed route 503 `auth_not_configured` |
| `SUPABASE_SERVICE_ROLE_KEY` | `src/observability/recorder.ts` and `_intakeWriter.ts` only | `agent_runs` not written, logged once as `recorder_unconfigured`; `route-intake` answers 503 `intake_unavailable` |
| `GATEWAY_MODEL`, `GATEWAY_THINKING_LEVEL` | gateway | defaults (`gemini-3.5-flash-lite`, `low`) |
| `GATEWAY_PRICING` | `src/model/pricing.ts` | the built-in list prices; JSON `{ "<model id>": [inputUsdPerM, outputUsdPerM] }` adds or overrides a model |
| `MODEL_CALLS_PER_HOUR` | `_budget.ts` | 20 per user per clock hour (1–1000); can only lower the cap in `model_budget_settings` |
| `MODEL_BUDGET_FAIL_OPEN` | `_budget.ts` | unset: a budget that cannot be counted is 503 `budget_unavailable`. `1` lets calls through (logged `budget_fail_open`); ignored when `VERCEL_ENV=production` |
| `LOG_LEVEL` | `log.ts` | `info` |

Local: `make dev-api` (`vercel dev`) serves the routes; `make dev` serves the SPA alone
and every agent runs its fallback.

## Observability

Two sinks, both populated by code in `src/`, not here:

**Structured logs** (`src/observability/log.ts`). One JSON line per event to stdout,
which Vercel captures as function logs. The field set is closed: ids, codes, numbers,
model names. No error objects, prompts, rows or intake text can reach a line.

Every line a handler emits carries `requestId` and `route`, set once per request by
`_request.ts` (Vercel's `x-vercel-id`, else a UUID) and propagated through
`AsyncLocalStorage`, so the `model_call` line, a `route_failure` and a `recorder_*`
line from one request can be joined. The same id is returned as the `x-request-id`
response header. `src/lib/api.ts` puts it on `ApiError.requestId`, and the intake form
shows it as "Reference: …" under an error, so a user's report leads to the exact lines.

| `event` | When | Level |
|---|---|---|
| `model_call` | every gateway call, success or failure: `agent`, `model`, `status`, `code`, `durationMs`, `inputTokens`, `outputTokens`, `retried`, `runId` | `info` success; `warn` absorbed failures (timeout, 429, 503, parse); `error` missing key / unclassified |
| `route_failure` | a handler step failed outside the gateway: `step`, `code`; `step: unhandled` is an uncaught throw (500) | `error` |
| `recorder_*` | the `agent_runs` write failed or is unconfigured | `warn` / `error` |

Successful requests on model-free routes (`pulse-health`, `engagement-transition`) and
successful RPC writes emit no line of their own; Vercel's request log carries their
status and duration.

**`agent_runs` table** (`src/observability/recorder.ts`, service role). A `length` or `content-filter` stop is recorded as a failure with the tokens it spent. One row per
gateway call: agent, org, engagement, model, prompt version, status
(`success` / `fallback` / `error`), error code, tokens, HITL tier, latency and
`cost_cents` — list price × tokens from `src/model/pricing.ts`, null for a model the
list does not know (`GATEWAY_PRICING` extends it) or a call that returned no usage. Append-only,
admin-read via RLS. The `agent_run_metrics` view (0006_views) aggregates it per
agent, org and day: error rate, fallback rate, p50/p95 latency, token sums, and the
staff override rate from `approvals`. `make metrics` prints it from the local stack.

Each draft's `agent_run_id` links the domain row to its run, so a saved draft can be
traced to the call that produced it.

## Testing

Four layers, each catching what the one below cannot. Only the first two run in
`make gate`; the third runs in CI as its own job and locally on demand; the fourth is a
person with a deployment URL.

| Layer | What is real | What is mocked | Run | CI |
|---|---|---|---|---|
| **Unit** — `api/__tests__/*.test.ts`, `src/**/__tests__/` | handler logic, zod schemas, HTTP mapping, log lines (`addLogSink`) | Supabase client, model gateway | `npm test` (in `make gate`) | `ci` job |
| **Database** — `supabase/tests/*.test.sql` (pgTAP) | schema, RLS, triggers, every RPC, `agent_run_metrics` | nothing (runs as each role inside a rolled-back transaction) | `make db-test` | `db-test` job |
| **Integration** — `api/__tests__/*.int.test.ts` | handlers in-process against the **running local stack**: Auth sessions, RLS, RPCs, the rows filed, `x-request-id` | the model only (`agents/scout/model`; the Envoy, Chronicle and Architect model paths in `cross-tenant.int.test.ts`, which asserts a refused request never reaches them) | `make api-test` (after `make db-start`) | `api-test` job |

### Unit

Hermetic: `vitest.config.ts` excludes `*.int.test.ts`, so `npm test` never needs
Docker or a key. Logging is asserted through `addLogSink()` (`src/observability/log.ts`)
or by parsing the JSON `console.error` lines — see `route-intake.test.ts` `logged()` —
so a step that must log (`route_failure` with `step: budget`, `model_call_failed` with
`errorName`) is pinned by a test, not by reading the code.

### Database

Runs each file as the API roles (`set role anon|authenticated|service_role`) with the
JWT claims PostgREST would set, inside one transaction that rolls back, so nothing it
seeds survives. Everything that is "derived server-side" above — tier from the run,
provenance, org scoping, the lifecycle guards, the budget counter — has its
assertions here (`rpcs.test.sql`), including the `agent_run_metrics` view
(`spine.test.sql`). The pgTAP suite is the authority on what the schema does; the
integration suite checks that the handlers drive it correctly.

### Integration

`make api-test` reads the local stack's URL and keys from `supabase status`, drops any
model key from the environment (a test must never reach a real model), and runs
`vitest.integration.config.ts`: the `api/` handlers called directly with a `Request`,
as Vercel would call them, against the real local Postgres, Auth and PostgREST. Each
file opens real sessions (anonymous for the intake form, an email+password staff user
owning a fresh organization for staff routes), calls the handler, then reads back with
the service role what the handler filed. It fails on zero tests, like `db-test`.

What it covers today (27 tests; ProPublica is stubbed to 404 by URL prefix so the suite stays offline-safe, each intake filing as `registry_lookup = not_found`): `health` 200 + `supabase: ok`; `route-intake` 401 /
400 / the fallback path filed as `L3` + `derived` / a seeded `success` + `L2`
`agent_runs` row filed as `L2` + `ai` with model and prompt version carried over / a
run recorded as `L3` filed as `L3` **whatever the result says** / a `fallback` run
refused by the RPC (`invalid_intake`, nothing filed) / a gateway error filed with no
run / the hourly budget spent on the real counter and the next intake filed from the
fallback (`model_budget_exceeded` flag, no run);
`pulse-health` as staff, as a session RLS hides the row from (404), and with no token;
`engagement-transition` the attested advance `initial_meeting → budget_check` (source
row completed, target opened, event detail carries `guard_deferred: contract`, replay
on the same key returns the same ids), the missing attestation (422), the first
transition on a business with no intake (422 `intake_approved`), and a business in
another organization (404); `scout-approve` an intake filed by a real anonymous
session through `submit_scout_intake()` reviewed, its business created and linked,
`initial_meeting` opened with the event carrying the key (then replayed on the same
key, refused on a new one), the business it opened advancing through
`engagement-transition`, a redirected intake refused with nothing created, the
submitter's own session (404: RLS hides the row) and no token (401), and an intake
under another organization (404).

Rows are cleaned up by `Cleanup` in `_stack.ts` except where no API role may delete:
`agent_runs` (append-only) keeps the seeded runs, tagged model `integration-model`;
`model_call_budget` prunes itself after a day; `audit_events` pins the organization and
staff user of any file that made a transition. Every leftover carries a fresh random
id, so it cannot change a later run; `make db-reset` clears them.

The file-level `vi.mock` of `agents/scout/model` is the one seam: `_stack.ts` refuses a
non-local `SUPABASE_URL`, and the model key is unset by the Make target, so the suite
cannot be pointed at a hosted project or a paid model by accident.

### Deploy check

**Paused:** the `deploy` job runs only when the repo variable `DEPLOY_ENABLED` is `true` (unset until #27 lands; see `stack/environments.md` › What is missing).

`cd.yml` captures the URL `vercel deploy` prints and polls `GET /api/health` (up to a
minute) until it answers 200 with `"ok": true`. Because `health` probes Supabase Auth
with the deployment's own env, a project with a missing or wrong `SUPABASE_URL` / anon
key fails the workflow here, not on the first visitor. Every per-deployment URL,
production included, is behind Vercel Deployment Protection, so the check uses
`vercel curl`, which mints a bypass token from `VERCEL_TOKEN` (or uses
`VERCEL_AUTOMATION_BYPASS_SECRET` when set). A plain curl only ever sees the 302, and
that is how #56 shipped. The body is asserted as well as the status, because a
cancelled deployment answers 200 with an HTML page.

### ESM imports

`package.json` is `"type": "module"`, and Vercel compiles each route to `.js` without
bundling, so Node's ESM loader resolves every import at runtime. Every relative import
reachable from `api/`, including the `src/` modules it pulls in, needs an explicit
`.js` (or `/index.js` for a directory such as `../types`). Vite and Vitest resolve
extensionless imports, so tests and the SPA build stay green without it, and #56 took
production down. `npm run type-check` also runs `tsconfig.api.json` (`NodeNext`, over
`api/`), which fails on a missing extension.

## Known gaps

- **Nothing is hosted yet.** Vercel envs and the Supabase project are issue #27;
  migration sign-off and `db push` are #28.
- **No log retention or alerting.** Vercel keeps function logs for a short window
  unless a log drain is configured. Drain, alerts on `agent_run_metrics` and a
  dashboard are roadmap D44, not filed. The request id and `cost_cents` are there for
  it to use.
- **The budget is per user, plus one global daily ceiling, not per IP.** Anonymous intake sessions are
  limited per IP by Supabase Auth (30 sign-ins/hour), each session by
  `MODEL_CALLS_PER_HOUR`, and the deployment by `global_daily_cap` in `model_budget_settings` (0018).
  A provider-side spend limit is still worth setting.
- **`cost_cents` is a list-price estimate**, not a bill: no caching discounts, no
  thinking-token surcharge, and `GATEWAY_PRICING` must be kept current when the model
  changes.
- **No CORS config.** Same-origin only, by Vercel default.
- **0007 is applied locally only** (as is everything else) until #27. The hosted
  intake needs the Salesforce integration (#52) too: the stand-in is local-only, so a
  hosted `route-intake` answers 502 `salesforce_unavailable` until it lands.
- **The model path is measured only by eval runs** — CI never calls a model, and
  `cd.yml` only polls `/api/health` after a deploy. Posting one real intake to a
  deployment is a hand step (sign in anonymously, `POST /api/route-intake`, then check
  the `model_call` log line and the `agent_runs` row by `x-request-id`).
