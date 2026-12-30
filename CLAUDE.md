# nonprofit-success-ai

Refs: typescript.md

## What this repo is

The **NYC-DSSG partner portal** — a single-repo TypeScript SPA, being extended with five
agents. The portal *is* this repo, not a service that talks to one. See
[.claude/specs/design-system.md](.claude/specs/design-system.md) for the direction decision, agent roster,
data models, and open items (U4, U5 and U7 are resolved there).

**Check the tree before trusting a section here.** The setup lands one piece at a time;
`*(target)*` marks what does not exist yet. `src/` is refactored by issue, not wholesale.

## Stack

| Concern | Choice |
|---|---|
| UI | React 19 + Vite 8 + TypeScript + Tailwind 4 (SPA — **not** Next.js) |
| Server | Vercel Functions under `/api` — 13 routes on 12 functions, the Hobby plan's limit, so a new route needs one removed or merged first and `nonprofits.test.ts` fails on a thirteenth (#137) (`health`, `keepalive`, `scout-poll`, `route-intake`, `architect-plan`, `envoy-draft`, `chronicle-draft`, `pulse-health`, `engagement-transition`, `scout-approve`, `volunteer-lead`, `nonprofits/search`, `nonprofits/[ein]` — the last two proxy ProPublica's Nonprofit Explorer, no model, `_propublica.ts`, and are one function: `nonprofits/[ein].ts` hands the segment `search` to `nonprofits/_search.ts`) + `_env.ts`/`_http.ts`/`_auth.ts`/`_request.ts`/`_budget.ts`/`_engagement.ts`/`_propublica.ts`/`_scoutRegistry.ts`/`_salesforce.ts`/`_website.ts`/`_idempotency.ts`/`_intakeWriter.ts` helpers (`_engagement.ts` reads the engagement facts the Envoy and Chronicle routes draft from, through the caller's RLS, and turns `engagement_events` into Chronicle's `eventSummaries` and `achievedOutcomes`, D48/D46) (`_scoutRegistry.ts` looks the intake's org up in ProPublica before Scout routes it, D50; `_salesforce.ts` is the one door to Salesforce — the intake's contact and its Lead with every answer go there and the row keeps the ids, #28/#52/#84; since #95 it also holds the REST client (client-credentials, `SALESFORCE_LOGIN_URL`/`_CLIENT_ID`/`_CLIENT_SECRET`, server-only) with `listUnroutedLeads()` and `writeScoutRouting()`, which never select a Lead's name, email or phone; `_website.ts` reads the applicant's mission from their website, public hosts only, never sent to a model, #84; `_idempotency.ts` claims an idempotency key before the model call so two concurrent requests on one key make one call and the loser replays the winner's row, 0019; `_intakeWriter.ts` is the intake route's one service-role write, `submit_scout_intake_keyed()` and `scout_intake_by_key()` only, and without `SUPABASE_SERVICE_ROLE_KEY` the route answers 503 `intake_unavailable`); tests in `api/__tests__/`. Every route but `health`, `keepalive` and `scout-poll` (both Vercel Cron, `CRON_SECRET`) requires a Supabase bearer token (`_auth.ts`). `scout-poll` (#95) is how a website application reaches Scout: daily, it routes at most five unrouted Leads (model, else the heuristic at L3) and writes the result to the Lead for staff to review in Salesforce; it writes no portal row and has not run against a real org yet. **The Scout intake path has no caller in the portal:** applications now come through the DSSG website (Web-to-Lead into Salesforce) and #89 removed the portal's Apply form and Scout review queue, so `route-intake` (files an intake via `submit_scout_intake()`, 0007), `scout-approve` (`approve_scout_intake()`), `src/lib/scoutIntake.ts`, the anonymous sign-in in `src/lib/session.ts` and the `scout_intakes` table remain, tested, but nothing in the SPA calls them. The Architect queue still lists `scout_intakes` rows with `review_status = 'reviewed'`, and none can be created from the UI. #95 replaces this path (a website Lead reaches Scout; the invite flow replaces `approve_scout_intake()`) and removes the dead code. The browser never writes `scout_intakes`. Every handler is wrapped by `handler()` (`_request.ts`): request id in every log line + `x-request-id`; model routes check the caller's hourly budget (`_budget.ts`) first, and a budget that cannot be counted fails closed (503 `budget_unavailable`; `MODEL_BUDGET_FAIL_OPEN=1` is a logged, non-production override). The three draft routes and `route-intake` run under `withIdempotencyClaim` (409 `draft_in_progress` after the wait); `route-intake` requires `idempotencyKey`, checks the budget first and runs under one 25 s deadline (504 `intake_timeout`). Relative imports reachable from `api/` carry `.js` / `/index.js` (Node ESM at runtime, #56); `type-check` enforces it via `tsconfig.api.json` (NodeNext). See `api/README.md` |
| Agents | Vercel AI SDK (`ai` + `@ai-sdk/google`), called only through `src/model/gateway.ts` |
| Data / auth | Supabase — Postgres, Auth, RLS, Realtime *(live — `src/lib/supabase.ts`)*. Stage changes go only through `transition_engagement()` (0005_lifecycle; partners hold no write on `engagements`); a business enters the pipeline only through `approve_scout_intake()` (0007, `POST /api/scout-approve`), the one writer of `businesses.scout_intake_id`. Migrations are `0001_core`–`0007_scout` (squashed 2026-10-08, the Scout files again 2026-10-25; originals in `migrations/reference/archived/`), then `0008_onboarding` (`users.onboarded_at`, set-once; no longer read by the app since the nonprofit check was removed, #88) `0009_learning` (`lesson_progress`, `learning_profiles` — the Learning Hub's own-row tables, no functions) `0010_learning_impact` (staff — `users.role = 'admin'`, not `is_admin()` — read Learning Hub rows for `/learn/impact`) `0011_learning_membership` (`learning_memberships`: lessons are available with membership, paid on Givebutter; own-row read, service-role writes; the prompt library at `/learn` is free) and `0012_intake_form` (the former Apply form's Google Form answers on `scout_intakes`, `salesforce_lead_id`, and the website-mission provenance — #84; the form itself is gone, #89; Lead fields in `docs/salesforce-lead-fields.md`) and `0013_journey` (`journey_quests`: a member's checked readiness quests, own rows; `journey_status`: DSSG's decision on a partner's application, the reason the client sees and their DSSG contact — staff (`users.role = 'admin'`) write, the business owner reads; #90), then `0014_volunteer_teams`, `0015_feedback` and `0016_volunteer_missions` (#108), then `0018_hardening` (`decide_approval()` is the only way an approval is decided and `authenticated` no longer holds UPDATE on `approvals`; `request_ethics_review()` writes the `assessment` approval; `businesses.certified`/`ein`/`type` are immutable to partners and `set_business_certification()` is the staff writer; `lesson_progress` writes need `has_learning_access()`; `engagement_events` FK is `on delete restrict`; `submit_scout_intake()` is `service_role`-only; `check_model_budget()` enforces a global daily ceiling from `model_budget_settings`) and `0019_idempotency_claims` (`claim_idempotency_key()` / `release_idempotency_key()`, and `submit_scout_intake_keyed()` / `scout_intake_by_key()` on `scout_intakes.idempotency_key`). Approvals are decided only through `decide_approval()`; no SPA caller yet for `request_ethics_review()` or `set_business_certification()`. The training path (`/training`, `/admin/training`, #124) is on for the official portal and the test site (`VITE_TRAINING_ENABLED=false` turns it off) and needs migration `0017_training`: roles come from claiming an email-bound invite, people are numbers rather than names, and the quiz key lives only in the database. Open Learning Hub decisions: `docs/learning-hub-open-questions.md`. **No PII in the app schema** (#28): people and orgs live in Salesforce, tables hold `salesforce_*_id` refs; `supabase/migrations/reference/salesforce/` is a local-only stand-in schema + seed (`[db.seed]`, never pushed). See `supabase/README.md` |
| Tests | Vitest (`src/**/*.test.ts` + `api/**/*.test.ts`, node) — 110 unit files (one skipped: `nonprofits.live.test.ts`), 109 of them in `__tests__/` dirs and one, `src/lib/clientJourney.test.ts`, beside its source (against the colocation rule below); integration suite `api/__tests__/*.int.test.ts` (`vitest.integration.config.ts`, `make api-test`, CI `api-test` job) runs the handlers against the local stack with only the model mocked (`cross-tenant.int.test.ts`: one nonprofit's session against another's engagement, business and intake through every engagement and intake route, #99); `cd.yml` polls `/api/health` after every deploy; pgTAP suite in `supabase/tests/` (`core` / `spine` / `rpcs` / `salesforce` / `onboarding` / `learning` / `learning_impact` / `learning_membership` / `intake_form` / `journey` / `idempotency` / `cross_tenant` / `cross_tenant_volunteer` / `volunteer_teams` / `feedback` / `volunteer_missions.test.sql` + `_shared/fixtures.psql`, one transaction per file, counts scoped to fixture ids; `make db-test`, runs in CI as the `db-test` job; `make metrics` prints the `agent_run_metrics` view (0006_views), needs `psql` — `brew install libpq`) |
| Evals | `src/evals/` + `targets.yaml` — heuristic + LLM-judge graders. `npm run eval:grade -- --gate` gates ten heuristic metrics at 1.0 (six structural: `scoutRouting`, `architectScoring`, `architectPlanStructure`, `pulseHealth`, `envoyDraftStructure`, `chronicleReadiness`; four grounding lints: `scoutGrounding`, `architectGrounding`, `envoyGrounding`, `chronicleGrounding`); judges stay `UNGATED` until a keyed run measures them; the heuristic job runs in CI as `eval-heuristics` (`--no-judges --gate`), the judge job is not live yet |

The Firebase-to-Supabase migration is **complete**: `firebase` is out of `package.json`,
RLS policies are the access-control layer. Do not add Firebase surface area.

`supabase/migrations/reference/` holds the two Firebase source docs (`firestore.rules`,
`firebase-blueprint.json`) the schema was ported from — history, not configuration.
`0001_init.sql` cites `firestore.rules` 98 times by line (`-- rules:NN`), so they stay
until that audit is no longer needed. See `supabase/migrations/reference/README.md`.

## Conventions

- **No secrets reach the client.** The `VITE_` prefix is the boundary — only prefixed vars
  reach the browser, and everything in `src/app/vite-env.d.ts` is public by definition. Adding
  `VITE_` to a model key or a Supabase service-role key publishes it. `vite.config.ts` must
  never `define:` an API key into the bundle (it inlined `GEMINI_API_KEY` until 2026-08-21;
  that block is gone and must not return). Model keys live in server-only env.
- **Every agent path needs a deterministic fallback** — a pure local heuristic used when
  the model call fails. `src/agents/scout/routing.ts` is the reference instance, covered by
  `src/agents/scout/__tests__/routing.test.ts`. Four-rule contract: `.claude/specs/design-system.md` §2.
- **Every agent needs at least one eval metric**, registered in `src/evals/registry.ts`
  with a fixture and a `targetsKey`, so `registry.test.ts` fails the build when a roster
  agent has none. Heuristic graders for mechanical correctness, LLM judges for prose.
  `targets.yaml` thresholds come from a measured pass rate — unmeasured metrics stay
  commented out and report `UNGATED`.
- **HITL tiering is a contract.** `L2` = high confidence + ready signal, agent acts
  (reversible). `L3` = everything else, agent drafts and a human approves. The tier is
  derived **server-side** so a model cannot grant itself `L2` — Scout through
  `deriveHitlTier()`, Architect as fixed `L3` via `submit_architect_draft()` (0004_drafts), which writes
  the draft beside a pending `charter` approval; Envoy and Chronicle the same way through
  `submit_envoy_draft()` / `submit_chronicle_draft()` (0004_drafts), each beside a pending L3 approval.
- Path alias `@` resolves to `src/`, in `tsconfig.json`, `vite.config.ts` and `vitest.config.ts`.
  `tsconfig.json` is `strict`.
- Import ordering, naming, and type-strictness follow `~/.claude/refs/typescript.md`.

## Gates

- Never commit, never push. Stage changes on the branch; the user reviews and commits.
- Always on a branch (`NPS-{NUM}-{slug}`), never `main`. Commits carry `(#{num})`.
- No code changes without a GitHub issue.
- Before any commit batch: `make gate` (`type-check lint test build`). CI runs the same
  four jobs per PR (the `ci` job also runs `npm run check:agents`: every `Agent(` in `.claude/skills` names a `subagent_type`, and `.claude/settings.json` carries its deny list), plus `eval-heuristics`, `db-test`, `api-test` and a `gitleaks` secret scan in `ci.yml`; `cd.yml` calls `ci.yml` as a reusable workflow and deploys (preview on
  PRs, `--prod` on push to `main`) only after it passes. Ten metrics are gated locally
  (`eval:grade --gate`); the heuristic eval job is live in `ci.yml`, the judge job is J3.
- `.env*` is unreadable to Claude by policy.

## Local layout

**Target layout, reached.** `src/` is `app/`, `components/`, `agents/`, `model/`,
`guardrails/`, `observability/`, `evals/`, `lib/`, `schemas/`, `types/`.
Follow these rules for new code; migrate existing code only in a refactor issue.

Concept layers are **flat under `src/`** — no `platform/` wrapper. Three zones, each with an owner:

| Zone | Layers | Owner |
|---|---|---|
| UI | `app/`, `components/` | Tony |
| Agents | `agents/`, `model/`, `guardrails/`, `observability/`, `evals/` | Ramsey |
| Shared | `lib/`, `schemas/`, `types/` | both — a change here is reviewed by both zones |

`api/` handlers belong to whoever owns the route (agent routes: Ramsey). The dependency
direction is the rule that matters:

```
app/, components/  ──┐
                     ├──> agents/ ──> {model,guardrails,observability}
api/               ──┘        │                    │
                              └──> {lib,schemas,types} <──┘   (UI imports these too)
```

Nothing in the agent layers imports from `app/` or `components/` — that is what lets
`api/` import agent logic without dragging React in. Shared layers import nothing above
them: no React, no agent code. *(All of these are lint-enforced in `eslint.config.mjs`: the agent-side arrows,
UI → `model/`/`observability/`/agent `model.ts`, and `lib/` → agents/UI.)*

- `src/app/` — SPA entrypoint: `App.tsx`, `main.tsx`, `index.css`, `vite-env.d.ts`.
- `src/components/{feature}/` — one subdirectory per feature (`admin/`, `approvals/`, `architect/`,
  `auth/`, `business/`, `chronicle/`, `client/`, `dashboard/`, `envoy/`, `layout/`, `learn/`, `pulse/`), one file per screen or card. There is no
  `scout/` directory since #89. A new agent's screens get a new subdir. `RouteErrorBoundary.tsx`, at the top of `components/`, wraps the routes in `App.tsx`: a screen that throws, or whose file is gone after a deploy, shows a message between the header and footer, not a blank page; a missing file gets one automatic reload, shared with the `vite:preloadError` listener in `main.tsx` through `src/lib/chunkReload.ts`, and nothing is reported anywhere yet (#145). `PageViews.tsx`, beside it, mounts Vercel Web Analytics in built sites only (cookieless page views, no user id); every event's address goes through `src/lib/pageView.ts` first, which reports the route with ids and invite codes replaced by their names and drops the query string and fragment. A route added to `App.tsx` must be added to `ROUTES` there (`pageView.test.ts` fails otherwise), and a new parameter is hidden unless it is added to `KEPT_PARAMS`. Nothing is collected until Web Analytics is switched on in the Vercel project (#145). `approvals/` holds the one approve/reject control every staff screen uses (#29); it calls the `decide_approval` RPC; `authHeaders.ts` builds the bearer header for the `src/lib/api.ts` callers. Components reach agents only
  through `/api` (with the agent's fallback on error) or pure agent functions — never
  `model/` or `observability/` directly.
- `src/agents/` — one directory per agent (`scout/`, `architect/`, `pulse/`, `envoy/`,
  `chronicle/`), pure logic, whether or not the path calls a model. No barrel `index.ts` —
  import the module (`agents/pulse/health`) so exports can't drift from a re-export list.
- `src/model/` — the gateway. The single place an agent calls a model (with a per-agent input cap, `MAX_INPUT_CHARS`, error `model_input_too_large`), so telemetry and
  error classification are not per-agent decisions.
- `src/guardrails/hitl.ts` — L1–L4 tiering. `deriveHitlTier()` is one switch over the whole
  roster precisely so a model cannot grant itself a tier by living in its own file.
- `src/observability/recorder.ts` — writes `agent_runs`. Service role, server-only.
  `log.ts` — structured JSON server logs from a closed field set; never pass it an error
  object, prompt or row (they carry intake data).
- `src/schemas/` — versioned zod wire contracts crossing `/api`. The source of truth for
  any shape validated at runtime.
- `src/evals/` — the grading harness. Imports agents; nothing imports it.
- `src/types/` — the import surface for shared types, re-exported from `src/types/index.ts`.
  See "Where a type goes".
- `src/lib/` — cross-cutting infrastructure (`supabase.ts`, `api.ts`, `lessons.ts`, `role.ts`, `domainRows.ts`), not agent
  logic. `supabase.ts` is the browser (anon, `VITE_`) client. `api.ts` is the SPA's `/api` caller:
  `postJson` (bearer token attached) and `withFallback`, which runs the agent's local
  heuristic when the route fails (its one caller is `src/components/pulse/usePulseSignal.ts`, which feeds Pulse's staff health card, `HealthCard.tsx`, and the partner's "what's happening now" panel, where `src/agents/pulse/partnerNote.ts` turns the signal into two day counts and never shows the staff status or reasons, #136; the staff Journeys tab shows the health card and Envoy's drafts per partner; Scout's fallback now runs inside the route). `transitionEngagement`, `requestEnvoyDraft` and `requestChronicleDraft` are the staff screens' callers (#29); `ApiError.condition` carries the guard name of a refused stage change. `role.ts` looks up the signed-in user's role and keeps a failed lookup distinct from "no role", so staff are not demoted to the partner view; `domainRows.ts` adapts generated row types to the hand-written domain types. There are two server-only service-role clients, `src/observability/recorder.ts` and `api/_intakeWriter.ts` (the intake route's, calling only `submit_scout_intake_keyed()` / `scout_intake_by_key()`); neither is exported. Every other `api/` route acts as the caller
  (anon key + the user's JWT, `api/_auth.ts`).
  The former `scoutRouting.ts`, `architectPlan.ts` and `architectScoring.ts` now
  live at `src/agents/scout/routing.ts`, `src/agents/architect/plan.ts` and `scoring.ts`.
- `api/` — Vercel Functions. Root-level by necessity: a non-Next Vercel project discovers
  functions at `/api` by filesystem convention. Leading-underscore files (`_env.ts`,
  `_http.ts`) are shared helpers, not routes.
- `docs/` — tracked, shared documentation: the PRD (pdf + html), the generated system-design
  record (html), `architect-design.md` (the superseded Architect source spec), the client-journey
  docs (`client-journey-vision.md`, `client-success-journey.md`), `learning-hub-open-questions.md`,
  `salesforce-lead-fields.md`, `code-map-design.md` (the design of the code map of the organization's repositories; Phases 1–4 built, and of Phases 5–7 everything that needs no decision; its section 9 lists what waits on one, #141), `pii-inventory.md` (where personal data goes, and the three known gaps, #99) and `operations.md` (restore drill, proven once on 2026-12-30; the agent alert; pausing the agents; incident steps, #137). Build contracts live in `.claude/specs/`, not here.
- `.claude/docs/` — plans, research, archive. **Git-ignored**, so nothing here is visible
  to collaborators; anything that must be shared belongs under `docs/`.
- `tools/code-map/` and `code-map/` — the code map of the organization's repositories (#141). The tool is
  Python + uv, outside the node toolchain and outside `gate`; it is not a Vercel function. Phases 1–3 are built:
  `make code-map` asks GitHub for the repository list, languages and file listing (no
  author, issue or pull request is read) and writes `code-map/inventory.json` and `code-map/INDEX.md` for all
  23 repositories, private ones included; then it checks out each active and hackathon repository at the
  recorded commit, without history, into `~/.cache/code-map/` and writes `code-map/repos/<name>/files.jsonl`,
  `symbols.jsonl` and `edges.jsonl` (files, functions/classes/types/routes/tables, imports and calls; data
  files are listed and never opened, secret files are neither listed nor opened, notebook outputs are never read). Each file gets a kind of work (`ai`, `data_prep`, `backend`, `frontend`, `infra`, or `tests`/`docs`, which are left out of the shares; a file whose imports make it two kinds has its lines split) from `tools/code-map/rules/classify.yaml`, and `files.jsonl` names the rule that set it; a wrong label is fixed in that file, not in the output. Status (`active` / `hackathon` / `inactive`) and kind are set by hand
  in `tools/code-map/repos.yaml`; a repository with no code is marked inactive by rule. `code-map/` is generated:
  never edit it by hand. The `code-map` CI job runs the tool's tests and `code-map check`, which fails on an
  email address or key pattern anywhere under `code-map/`, on a repository whose three files are missing or
  stale, and when the output for four real files differs from the hand-made answers in `tools/code-map/golden/`, and when more than 15% of a repository's lines match no classification rule.
  This repository's own entry is as of the commit `make code-map` last ran at, so it trails `main`.
  Phase 4 (profiles) is built: `code-map/repos/<name>/profile.md` is the one file under `code-map/` a model
  writes, drafted in a maintainer's session with the `repo-profile` skill (`.claude/skills/repo-profile/`) and
  approved by a person in a pull request. The skill reads source only through `code-map show <repo> <path>`
  (files the map read, notebook outputs stripped), at most 25 files per repository. In a profile, backticks are
  for repository paths only; `code-map check` fails on a backticked name `files.jsonl` does not list, a missing
  section, or a `Profiled:` line that disagrees with the inventory. `make code-map-profiles` links profiles from
  the inventory and `INDEX.md`. Ten are drafted (four hackathon, six public active); the three private
  repositories are not profiled until @jyr-ai settles decision 6 of `docs/code-map-design.md`.
  Phase 5's technology table is built: `tools/code-map/rules/tech.yaml` names each technology and the packages
  or file paths that show it, each mapped repository's inventory entry carries `technologies`, and
  `code-map/TECH.md` lists which repository uses what. It is derived from the committed `files.jsonl` and
  `edges.jsonl`, so `make code-map-tech` is offline; `code-map check` fails when the list or the page is stale.
  An import is counted, not a call. The parts of Phases 5–7 that need no decision are built too.
  A repository can carry a manifest, `.dssg/project.yaml` (kind, partner, event, planned stack; no people),
  which sets its status when `repos.yaml` has no line for it; `repos.yaml` wins, and a manifest that fails any
  test is ignored whole. `code-map/MAINTENANCE.md` (`make code-map-maintain`) lists what each service (active, kind `service`;
  hackathon repositories and websites get none) could improve: the items of its profile's `## What to improve`
  section, which a service profile must have (one to five, each naming a file, written in the profile session
  and reviewed with it), and six fixed checks (README, description, license, CI, tests, six months without a
  push); nothing is filed anywhere. `tools/code-map/references.yaml` is the hand-written list of outside
  projects (`make code-map-references`); it is empty, so there is no `REFERENCES.md`. `tools/code-map/template/`
  holds the contents of the organization's project template until an organization owner creates that
  repository. `.github/workflows/code-map.yml` is the weekly run (Mondays, or by hand): it refreshes the public
  repositories, carries private entries over unchanged, and opens one pull request from the branch
  `code-map/weekly` whose text (`code-map report`) is the list of what a person has to do. It is not part of
  `gate` or `ci.yml`, has not run on GitHub yet, and needs the repository setting "Allow GitHub Actions to
  create and approve pull requests". Still open, none of it code: the hackathon events, four unconfirmed
  statuses, the private profiles, the GitHub App for private repositories, the template repository, the
  reference list, and whether a maintenance proposal is ever filed (section 9 of the design doc).

### Tests colocate

Vitest picks up `src/**/*.test.ts`; there is no root `tests/`. Every test lives in a
`__tests__/` directory beside its source — `src/agents/{agent}/__tests__/`,
`src/evals/__tests__/`. A test file sitting directly beside its source is the drift this
prevents. New `__tests__/` directories need no config change.

`test` is plain `vitest run` — no `--passWithNoTests` — so a test-glob mistake fails loudly
instead of reporting green. Keep it that way.

### Where a type goes

The test is **who imports it**, not what it describes:

- **Crosses the `/api` wire → `src/types/`.** If a handler in `api/` and a caller in `src/`
  must agree on the shape, it is a shared contract — `ScoutRoutingInput`, `ScoutResult`,
  `MaturityResult`, `ArchitectPlanRequest`, `PulseInput`, `EnvoyInput`, `ChronicleInput`.
- **Read only by one agent's internals → stays with the agent.** `CsaScoredAnswers`
  (`architect/scoring.ts`) has no importer in `api/` or `src/lib/`.

**One definition per shape.** If a wire shape has a zod schema in `src/schemas/`, its type
is inferred, never hand-written beside it — e.g. `src/types/scout.ts` holding
`export type ScoutResult = z.infer<typeof scoutResultSchema>` (a type-only import, so the
`schemas → types` constant import does not form a runtime cycle). Shapes with no runtime
validation (UI-only view models, `ScoutIntake`) stay hand-written interfaces; DB row types
come from `supabase gen types`. Migrate per agent as its wire schema lands, not wholesale
(Scout, Architect, Envoy and Chronicle done).

By the same test, `src/evals/types.ts` — Zod schemas validating JSONL fixtures at runtime,
never crossing the wire — is a different concern from `src/types/` and does not merge into it.

Import shared types from the barrel (`../types`), not the module (`../types/scout`). It
resolves to `src/types/index.ts`.
Agent directories have no barrel; only `src/types/` does.

## Refs

Global (`~/.claude/refs/`): typescript.md

Repo-local (`.claude/specs/`):

| Path | What it covers |
|------|----------------|
| `roadmap.md` | **The delta registry** — owns every `D{n}`/`C{n}`. Specs and the design record cite it; neither mints |
| `design-system.md` | Scope, direction decision, container model, execution semantics (§8) — the root doc |
| `stack/environments.md` | Deployment config (local / staging / prod) |
| `stack/` | How to write code: `react-vite.md`, `vercel-ai-sdk.md`, `vercel-functions.md` |
| `db/` | Data model (incl. provenance §7), security + trust boundaries, access model, `lifecycle.md` (the state machine), `intake-sheets.md`, Supabase conventions (`supabase.md`). Named `crm/` in older specs and docs; the directory is `db/` |
| `platform/agents/` | One spec per agent: `scout.md`, `architect.md`, `pulse.md`, `envoy.md`, `chronicle.md` |
| `platform/services/` | `contract-consent.md`, `nonprofit-lookup.md` |
| `platform/infra/` | `eval-harness.md`, `model-gateway.md`, `observability.md` |
| `platform/knowledge.md` | Knowledge base design (PROPOSED — D30–D41, nothing built) |

The initiative doc and PRD are frozen; the shared copies are the HTML in `docs/`, and the
markdown sources sit in `.claude/docs/archive/specs/` (git-ignored). Specs cite the PRD by
section (`PRD §8`), never by line. `src/app/index.css` is the styling source of truth; the
old `design-interface.md` had drifted and was retired 2026-10-08.

Read stack refs + the relevant component spec before writing code here.
