# Delta registry — the single owner of D and C numbers

**Status:** Active. Created 2026-08-21 to end a namespace collision; restructured 2026-10-08 to
follow the ownership plan (milestones M0–M6, one GitHub issue per person); refreshed 2026-12-23
against `main` and the reorganised tracker (#94).

This file **owns** every delta number in this repo. Component specs cite these numbers; none
mints its own. Build state is recorded here and nowhere else — a spec's `Status` line points at
its rows.

## The rule

- **`D{n}` — build items.** Something to write, wire, or migrate.
- **`C{n}` — crm decisions.** Resolved by *deciding*, not building.
- **Never renumber. Only append.** Issues, plans and specs cite these; a renumber rebinds every
  citation. Rows move between sections below as state changes; the number never changes.
- **A spec cites, never mints.** Add the row here first, then cite it. Local milestone labels in
  a spec (`M1`, `M2` in `db/security.md`) are not registry numbers.
- **`R{n}`, `T{n}`, `#{n}`** are the ownership plan's work packages and the GitHub issues
  (`.claude/docs/research/ownership-plan.md`, git-ignored). They group rows; they do not replace
  them. Plate numbers (`C3.1` …) live only in each spec's header.

Why this exists: before this file, `.claude/specs/` and the generated design record each
minted `D1`–`D18` independently and agreed on none of them
([`delta-namespace-decision.md`](../docs/delta-namespace-decision.md)).

---

## Where things stand

State on `main` at 2026-12-23 (#94). Milestones M0–M6 are the original ownership plan; the open
work is now an ordered list of issues (next section).

| Milestone | Scope | Owner · issue | State 2026-12-23 |
|---|---|---|---|
| M0–M5 | Schema, validation harness, the five agents end to end, lifecycle command, drafts, provenance, evals, hardening, CI (R1–R12) | Ramsey · #26 | **Done, on `main`** (#26 closed 2026-10-23; `agent-validation` merged in #41). Built-row list below |
| M4 | Migrations review and sign-off, then `db push` | Carlos · #28 | **Done** (#28 closed 2026-10-29); migrations `0001`–`0013` on `main`. Access-model and tenancy decisions (C1–C4) are still open |
| M4 | Hosted Supabase + Vercel envs + CD secrets | Jian · #27 | Open, mostly done: hosted deploys run through `cd.yml` with the pinned CLI (`npx vercel`), production `/api/health` is 200, the env inventory is in `stack/environments.md`. Left: model keys in Actions secrets, and a yes or no from Jian on moving off the personal Vercel account |
| M5 | CI | Ramsey · #26 | `ci`, `eval-heuristics`, `db-test` and `api-test` jobs live in `ci.yml`; the judge job (D28) needs #27's keys |
| M2–M5 | Screens for the five agents | Tony · #29 | Open. Scout's Apply form and review queue were removed (#89). Architect has screens, with approve/reject and the maturity radar. Staff screens for Pulse (health, stage change), Envoy (request, approve) and Chronicle (request, approve, promote lesson) are on `/business/:id`; all approvals go through one control (`src/components/approvals/`). Not built: editing a draft, sending, the client-facing Pulse and Envoy screens (D52) |
| — | Learning Hub, client journey, staff Journeys tab | Tony / Ramsey · #82, #87, #88, #90, #91 | **Done, on `main`**: `/learn` (free prompt library; lessons with membership), `/journey` quest trail, `/admin/journeys`; migrations `0008`–`0013`. Not tracked by a D row |
| — | Salesforce as the CRM; no PII in the app schema | Karthik / Ramsey · #28, #52, #84 | Schema done; `api/_salesforce.ts` talks only to the local stand-in. Live integration is D51 (#95) |
| M5 | Production monitoring (B2) | Jian · #99 | Not built; folded into D54 |
| M6 | Knowledge base | Jian decides · #30 | Decision pending; nothing built; ranked after the pilot |

What changed since 2026-10-08: applications moved to the DSSG website (Web-to-Lead into
Salesforce, #88, #89), so the portal's Apply form and Scout review queue are gone. `route-intake`,
`scout-approve`, `scout_intakes` and `approve_scout_intake()` remain with no UI caller until the
Lead-to-Scout path (D51) replaces them.

### Order of work (set 2026-12-23)

#94 → #96 Chronicle slice (D48, then D46) → #95 (D51) → #98 (D53) → rest of #96 with #29 (D52) →
#99 (D54) → #100 (pilot) → #30, then #97.

| Order | Issue | Rows | Why here |
|---|---|---|---|
| 1 | #94 | — | Docs match `main`; no behaviour change |
| 2 | #96, Chronicle slice | D48, D46 | D48 done; D46 built, its writer undecided |
| 3 | #95 | D51 | The next end-to-end milestone: a website application reaches a portal invite | **Built 2026-12-30, untested against an org:** the REST client in `_salesforce.ts` (client credentials), `GET /api/scout-poll` (cron, routes unrouted Leads, writes five `Scout_*__c` fields back), `routingInputFromLead()` (title only, no name). **Not built:** sandbox setup, the invite flow, dead-code removal
| 4 | #98 | D53 | Reuses #95's Salesforce REST adapter |
| 5 | #96, the rest, with #29 | D52, D25, D28, D45 | Pulse and Envoy in the journey need #95; judge job needs #27's keys |
| 6 | #99 | D54, D44, D29, C1 | Release gate before the pilot |
| 7 | #100 | D25 (raters) | Pilot with 2–3 partners; produces the report that feeds #30 and #97 |
| 8 | #30, then #97 | D30–D41 | Decided on what the pilot shows; the skill pack in #97 is independent and can ship any time |

"Validated" for an agent means: the SPA calls its `/api` route with the deterministic fallback
proven by a test; a golden set of ≥ 20 hand-authored cases; fallback and model graded on the same
fixtures; the `targets.yaml` threshold set at the measured rate; `make gate` and
`eval:grade --gate` green.

---

## D — build items

### Built — M0–M5, Ramsey (#26)

Everything here is on `main` (merged from `agent-validation`, #41), migrations `0001`–`0007`
applied and covered by the pgTAP suite. Rows describe what landed at the time; where the app has
since changed (the Apply form is gone, #89), the Landed column keeps the history.

| # | Item | Landed | Spec |
|---|---|---|---|
| D1 | Server boundary — `api/route-intake.ts`, model key server-side, bearer auth (`api/_auth.ts`), anonymous sign-in for the public form (0001_core); the route files the intake through `submit_scout_intake()` (0007) and the browser never writes `scout_intakes` | R1 2026-08-22, SPA wired R4 2026-10-06, server-side write 2026-10-08 | `platform/agents/scout.md` |
| D2 | Architect end-to-end — `api/architect-plan.ts`, idempotent replay, model enrichment over the `buildTemplate()` fallback | R5 2026-10-06 | `platform/agents/architect.md` |
| D3 | Model gateway — `src/model/gateway.ts`, failure ladder, provider abstraction | R1 2026-08-22, hardened R2/R3 | `platform/infra/model-gateway.md` |
| D4 | Observability — `agent_runs` recorder, `0001_core.sql` | R2 2026-08-22 | `platform/infra/observability.md` |
| D47 | API hardening — request id on every log line and `x-request-id` (`api/_request.ts`), uncaught throws → logged 500, `cost_cents` from `src/model/pricing.ts`, per-user hourly model budget (`check_model_budget()`, 0007, 429), `health` probes Supabase (503 when unreachable); drain/alerts/dashboard stay D44 | 2026-10-08 | `stack/vercel-functions.md`, `platform/infra/observability.md` |
| D49 | ProPublica nonprofit lookup — `GET /api/nonprofits/search` (q / state / NTEE / subsection / page) and `GET /api/nonprofits/:ein` (filings + IRS master-file amounts), bearer required, server-side only, browser-cached; `src/schemas/nonprofit.ts`, `searchNonprofits()` / `getNonprofit()`; answers GitHub #14's three questions | 2026-10-14 (#14) — client `searchNonprofits()` / `getNonprofit()` in `src/lib/api.ts`; UI trigger + HubSpot push (D35) later | `platform/services/nonprofit-lookup.md` |
| D50 | Scout registry enrichment — `api/route-intake` looks the applicant up in ProPublica (`api/_scoutRegistry.ts` over the D49 helpers; EIN or exact-name match) before routing; `ScoutRoutingInput.registry` feeds the heuristic's tiebreak, flags and one rationale sentence and the prompt (`scout-routing-0.07`, registry line inside the partner-data block); `scout_intakes.registry` + `registry_lookup` (0007_scout, `submit_scout_intake()` copies them); intake card "IRS registry" block, optional EIN on the form; 6 `scoutRouting` cases incl. an adversarial registry twin (35 total) | 2026-10-14 (#14) | `platform/agents/scout.md` §"The IRS registry record", `platform/services/nonprofit-lookup.md` |
| D5 | Approval spine — `deriveHitlTier()`, `0002_approvals.sql` (queue UI is D26 / #29) | R2 2026-08-22 | `design-system.md` §2 |
| D6 | Wire contracts — `src/schemas/`, `z.infer` types for Scout, Architect, Envoy, Chronicle, Pulse | R2–R8, complete 2026-10-07 | `design-system.md` §2 |
| D7 | Scout to `src/agents/scout/` + first test suite | R1 2026-08-22 | `platform/agents/scout.md` |
| D8 | Architect to `src/agents/architect/` + tests | R1 2026-08-22 | `platform/agents/architect.md` |
| D10 | Envoy agent — `src/agents/envoy/draft.ts`, `api/envoy-draft.ts`; drafts persisted L3-gated via `submit_envoy_draft()` (0004_drafts) | R1 2026-08-22, persistence R8 2026-10-07 | `platform/agents/envoy.md` |
| D11 | Chronicle agent — readiness gate, model synthesis, `api/chronicle-draft.ts`; drafts via `submit_chronicle_draft()` (0004_drafts) | R1 2026-08-22, persistence R8 2026-10-07 | `platform/agents/chronicle.md` |
| D12 | Eval harness — graders + judges, now ten heuristic metrics gated at 1.0 (six at landing), `eval-heuristics` job in `ci.yml` | R3 2026-08-22, CI R11 2026-10-07 | `platform/infra/eval-harness.md` |
| D13 | Pulse agent — `computePulseSignal()`, `api/pulse-health.ts`, deterministic only | R2 2026-08-22, API R6 2026-10-07 | `platform/agents/pulse.md` |
| D15 | Chronicle → Scout feedback — `promoted_lessons` + `src/lib/lessons.ts` at review time (UI is #29) | R9 2026-10-07 (0004_drafts) | `platform/agents/chronicle.md` |
| D16 | `engagement_events` producer — `transition_engagement()` appends one event per transition | R7 2026-10-07 (0005_lifecycle) | `db/lifecycle.md` §2 |
| D17 | Stage enum ratification — six stages | Resolved 2026-08-21 | `db/lifecycle.md` §1 |
| D18 | `engagements.stage` writer — the transition command owns it | Resolved 2026-08-21, enforced in 0001_core | `db/lifecycle.md` §2 |
| D19 | `POST /api/engagement-transition` — guards, events, idempotency, L3 approval row | R7 2026-10-07 (0005_lifecycle) | `db/lifecycle.md` §2 |
| D20 | Provenance — `provenance_source` columns on AI content (0004_drafts), `engagement_events.approval_id` (0003_delivery), `scout_intakes` routing provenance (0001_core), `provenance_chain` view (0006_views) | R8 + R12 2026-10-07 | `db/data-model.md` §7 |
| D21 | Chronicle learning artifact — `lessons` with prediction/outcome, `promote_lesson()` | R9 2026-10-07 (0004_drafts) | `platform/agents/chronicle.md` |
| D22 | Trust boundary — partner writes to `engagements` revoked; the self-transition hole found 2026-08-21 is closed | R7 2026-10-07 (0001_core) | `db/security.md` §2a |
| D23 | Scout eval suite — `scoutRouting` 21 cases gated at 1.0; `scoutRationale` judge UNGATED | R4 2026-10-06 | `platform/agents/scout.md` |
| D24 | Architect eval suite — `architectScoring` 25, `architectPlanStructure` 23 gated at 1.0; `architectCharter` judge UNGATED | R5 2026-10-06 | `platform/agents/architect.md` |
| D31 | Architect HITL gate — `submit_architect_draft()` (0004_drafts), direct writes revoked (0001_core), approval badge | R5 2026-10-06 | `platform/agents/architect.md` |

### Open — Ramsey

| # | Item | State | Blocked by | Spec |
|---|---|---|---|---|
| D25 | Chronicle eval suite — readiness fixtures gated (`chronicleReadiness`); the three judge dimensions and the κ protocol need a keyed run and two blind raters | PARTIAL · κ protocol spec'd R10 | D28, #29 raters | `platform/agents/chronicle.md` |
| D28 | Eval CI — `eval-heuristics`, `db-test` and `api-test` live in `ci.yml`; the judge job (`eval-judge`, R14) and measured judge thresholds remain | PARTIAL | #27 secrets | `platform/infra/eval-harness.md` |
| D45 | `POST /api/send-communication` — the Envoy send step: provider, `sent_at`, the L4 question | GAP (R16) | #28 provider decision, D10 | `platform/agents/envoy.md` |
| D46 | `achievedOutcomes?: string[]` on `ChronicleInput` — Chronicle reads achieved outcomes from `engagement_events`; the field exists, `api/_engagement.ts` reads it from `milestone_completed` events' `detail.outcome`, and the template and model path stamp `outcomes` from it in code; a success criterion is never promoted (enforced in `achievedOutcomesOf` and both Chronicle graders). **Open:** `detail.outcome` is a convention chosen in #96, not a decided contract; no UI or route writes it yet, so `outcomes` is `[]` in practice. It is unverified free text, and RLS lets a partner insert a `milestone_completed` event on their own engagement, so decide the writer (staff-authored events or a dedicated event kind) before the pilot | PARTIAL (2026-12-23, #96) · needs a decision on the writer | — | `platform/agents/chronicle.md` |
| D48 | Chronicle caller reads `engagement_events` into `eventSummaries` — `api/_engagement.ts` turns each event row into one short line (≤10, ≤200 chars, PII-free) for `ChronicleInput.eventSummaries`; `summariseEvents` + `loadChronicleEvents`, wired into `api/chronicle-draft.ts`. Latest 10 events, built from the event kind, the UTC day and known stage names only, never free text. Prompt `chronicle-draft-0.08` | DONE (2026-12-23, #96) | — | `platform/agents/chronicle.md` §2 |
| D51 | Salesforce live integration (#95) — REST adapter behind `api/_salesforce.ts`, a website Lead reaches Scout, a staff review surface, the invite flow (replaces `approve_scout_intake()`), then removal of the dead intake code. Two decisions first (Jian, Karthik, Ramsey): how a Lead reaches Scout, where staff review the routing | GAP · decisions open (2026-12-23) | decisions in #95; sandbox exists (#52) | `platform/services/nonprofit-lookup.md`, `platform/agents/scout.md`; design record #52 |
| D52 | Agent platform phase 2 (#96) — the umbrella for what is left on the agent side: D48 and D46 (unblocked), Pulse in the journey, Envoy in the journey, model provider in `src/model/gateway.ts`, D28 / D25 judge evals, D45 send route. Rule: each item names who sees the output and who approves it | PARTIAL · Chronicle slice (D48, D46) first | D48 and D46 none; journey items need D51; provider and judges need #27 | `platform/agents/*.md` |
| D53 | Givebutter (#98) — signed webhook receiver with a service-role staging table, membership activation of `learning_memberships` (0011), donations to Salesforce through D51's adapter, retention purge, reconciliation | GAP · four decisions open (Jian) | D51; #52 questions 2 and 3 | design record #52 |
| D54 | Production readiness (#99) — cross-tenant tests for `journey_quests`, `journey_status`, `lesson_progress`, `learning_profiles`, `learning_memberships`; invite/access lifecycle; approval-bypass check; webhook checks; PII inventory in `docs/`; tenancy (C1, D29) resolved or accepted; restore drill; monitoring (D44); incident note. A release gate before the pilot | PARTIAL (2026-12-23) · cross-tenant tests done in `supabase/tests/cross_tenant.test.sql` (no `/api` route touches these tables) and, 2026-12-30, `cross_tenant_volunteer.test.sql` (the 0014–0016 volunteer and feedback tables) and `api/__tests__/cross-tenant.int.test.ts` (the engagement and intake routes, called as another tenant); the PII inventory is `docs/pii-inventory.md` (2026-12-30; three gaps listed there, two on the Scout intake path for #95); the CI `db-test` job now fails when a pgTAP test fails (`pipefail`) | rest need D51 and D53 | `db/security.md`, `db/access-model.md` |

### Open — Tony (#29), logic wiring by Ramsey (R15)

| # | Item | State | Blocked by | Spec |
|---|---|---|---|---|
| D26 | `demoStore` → Supabase — `demoStore` and demo mode are gone (#79) and the screens read Supabase; the review queue went with #89. Approvals are decided where the draft is shown (Architect plan, Envoy and Chronicle panels) and a lesson is promoted from the Chronicle panel. Left: a cross-engagement approval queue (from D5), a lessons list across engagements (from D15) | PARTIAL | — | `platform/agents/scout.md`, `architect.md` |
| D27 | In-app contract signature UI — charter preview + typed-name form (stub until D9) | GAP | D9 | `platform/services/contract-consent.md` |

### Open — Carlos: decide first, then file the build (#28 itself closed 2026-10-29)

| # | Item | State | Blocked by | Spec |
|---|---|---|---|---|
| D9 | Contract & Consent gate — `engagement_contracts`, server timestamp, immutable write, PDF + email provider | SPECIFIED | #28 provider decision | `platform/services/contract-consent.md` |
| D29 | Tenancy — three roles, project-scoped; replaces 0001_core's org model (the pgTAP assertion labelled `KNOWN WRONG` flips when it lands) | SPECIFIED, deferred | C1, C2 | `db/access-model.md`, `db/data-model.md` |

### Open — Jian

| # | Item | State | Blocked by | Spec |
|---|---|---|---|---|
| D43 | Hosted deployment — Supabase project, Vercel envs (`VITE_` client, service-role and model keys server-only), Actions secrets, `cd.yml` preview + `--prod`, `api/health` 200 on both | PARTIAL (#27, 2026-12-23) · deploys live, CLI pinned, env inventory written; model keys in Actions secrets and the Vercel account decision remain | — | `stack/environments.md` |
| D44 | Production monitoring — log drain ≥ 30 days, alert on `agent_run_metrics` error/fallback rate, one dashboard, auto-pause runbook | FOLDED INTO D54 (#99, 2026-12-23) | D43 | `platform/infra/observability.md` Q5 |

### Superseded and dropped

Kept so a citation still resolves. Numbers never change.

| # | Item | State | Why | Spec |
|---|---|---|---|---|
| D42 | Anonymous-to-member conversion — an intake visitor who later signs up keeps the `auth.users` row but `handle_new_user` never fires; needs an on-update trigger or first-sign-in provisioning before sign-up from the intake flow ships | **SUPERSEDED** 2026-12-23 | The anonymous intake form it guarded is gone (#89), so no visitor signs in anonymously and later signs up; a partner now enters through the invite flow, which links the new account to its Lead (D51) | `platform/agents/scout.md` Rules; 0001_core |
| D35 | HubSpot CRM sync — bidirectional, idempotent | **DROPPED** 2026-12-23 | The CRM is Salesforce (#52, #28); the integration is D51. The HubSpot placeholder in `.claude/docs/research/hubspot-mcp.md` (git-ignored) is history | — |

### M6 — Knowledge base, gated on #30 (Jian decides)

Nothing here is filed or built until #30 records go / no-go, what goes in, and who approves access.
The three build issues may be redefined by that answer.

| # | Item | Package | Blocked by | Spec |
|---|---|---|---|---|
| D40 | Code-embedding storage decision — symbol vectors in `document_chunks` or beside `code_symbols` | KB-1 (decide in the migration) | #30 | `platform/knowledge.md` §8 |
| D37 | Knowledge schema — pgvector, `document_chunks`, org-scoped RLS mirroring `documents` (0003_delivery) | KB-1 | #30, D29 | `platform/knowledge.md` |
| D32 | Retrieval — `src/knowledge/`, hybrid search, `/api/knowledge-search` | KB-1 | D37 | `platform/knowledge.md` |
| D38 | Retrieval eval — recall@10 on a golden set, registered in `src/evals/registry.ts` | KB-1 | D32 | `platform/knowledge.md` |
| D41 | Degraded-arm retrieval eval — recall@10 with FTS unavailable | KB-1 | D38 | `platform/knowledge.md` §7 |
| D33 | Ingestion — manual staff upload first, redaction before embedding; Granola as a second adapter once #30 confirms its export | KB-2 | KB-1, #28 privacy | `platform/knowledge.md` |
| D39 | Redaction log — per-chunk rule id, span offsets, timestamp | KB-2 | D33 | `platform/knowledge.md` §5 |
| D14 | Scout meeting intelligence — summaries only, folded into ingestion | KB-2 | #28 privacy | `platform/agents/scout.md` §2 |
| D30 | Codemap indexer | **Dropped** pending #30 — developer tooling, no user | — | `platform/knowledge.md` |
| D34 | `/api/mcp` read-only MCP server | **Dropped** pending #30 | — | `platform/knowledge.md` |
| D36 | Plugin registry, `tool_calls` audit | **Dropped** pending #30 | — | `platform/knowledge.md` |

Retrieval as an agent tool (KB-3: Scout and Architect get a search tool and an eval shows quality
improves) gets its D-number when KB-1 and KB-2 are filed.

---

## C — crm decisions

These were to land as comments on #28 before any migration was written; #28 closed 2026-10-29 with all four still open. The tenancy question (C1, D29) is now a task in #99 (D54): resolve it or accept it explicitly for the pilot.

| # | Decision | State | Blocks | Spec |
|---|----------|-------|--------|------|
| C1 | Tenancy model — owner-scoped vs organization-scoped vs project-scoped three-role model | OPEN · recommendation in `db/access-model.md` | D29, every RLS policy | `db/data-model.md` §1 |
| C2 | `projects` vs `engagements` — how a project relates to the stage rows | OPEN | C1, `unique (business_id, stage)` scope | `db/access-model.md` |
| C3 | Stage-name ratification with the team — `data_ethics_committee` is the one most likely to be questioned | OPEN · engineering settled by D17 | nothing structurally | `db/lifecycle.md` §1 |
| C4 | Reversal past a signed contract — does re-advancing require a new signature? | OPEN · needs counsel, not design | backward transitions across a signed charter | `db/lifecycle.md` §10 |

---

## Adding an entry

1. Append a row with the next free number (next: **D55**, **C5**). Never reuse, never renumber.
2. Put it in the section for its owner and milestone; move it to **Built** when it lands, keeping
   the number.
3. Cite it from the spec as `D19` — do not restate the description.
