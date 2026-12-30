# DSSG Success Portal

The partner portal for **Data Diplomats / DSSG NYC** (Data Science for Social Good). One codebase serves two audiences.

## Purpose

### Part 1: a human-centered AI education journey for pro bono clients

Pro bono nonprofit clients sign in and follow their journey with DSSG: a quest trail from application to a finished project, with the Learning Hub beside it. It offers:

- **Best practices** for adopting data and AI responsibly, shaped by each organization's readiness rather than a one-size-fits-all syllabus.
- **A curated list of resources, tools and courses**: a free prompt library at `/learn`, and short lessons, badges and certificates for members.
- **Hands-on practice.** The lessons apply AI to everyday nonprofit work (grant search and writing, spreadsheets, presentations, volunteer engagement), so a client learns by doing the work it already has.

### Part 2: project management and volunteer matching for Data Diplomats

The portal also runs the Data Diplomats side: tracking each engagement through its six-stage lifecycle, the Architect's assessment and 90-day plan, and DSSG's decision on each application. Matching volunteers to clients is specified in the access model and not built.

The built-in AI agents are the reason this scales. **The AI handles repetitive work (triage, scoring, drafting, monitoring); people handle judgment (approving, deciding, building the relationship).** An agent never changes state on its own authority. It produces a proposal that deterministic code checks and a human authorizes (see [Human-in-the-loop](#human-in-the-loop-ai-proposes-people-decide)).

### Status

| Capability | State |
|---|---|
| Sign-in (email/password, Google), staff dashboard, per-business engagement roadmap (`/business/:id`) | Built |
| Client journey (`/journey`): quest trail, readiness quests, DSSG's decision, "what's happening now" | Built |
| Staff Journeys tab (`/admin/journeys`): decisions, contacts, time in stage | Built |
| Learning Hub: free prompt library; lessons, badges and certificates with membership | Built. Membership is paid on Givebutter and granted by hand; automating it is [#98](https://github.com/dssg-nyc/nonprofit-success-ai/issues/98) |
| Architect: assessment, maturity scoring, charter and 90-day plan | Built, with screens; staff approve or reject the drafted plan on its page. Its queue has no feed until [#95](https://github.com/dssg-nyc/nonprofit-success-ai/issues/95), and signing the charter is not built |
| Scout: intake triage | Logic, route, tests and evals are built. **No screen calls it.** Applications moved to the DSSG website (Web-to-Lead into Salesforce) and the portal's Apply form and review queue were removed ([#89](https://github.com/dssg-nyc/nonprofit-success-ai/issues/89)); reconnecting Scout is [#95](https://github.com/dssg-nyc/nonprofit-success-ai/issues/95) |
| Pulse, Envoy, Chronicle | Logic, `/api` routes, tests and evals built. Staff screens sit on the engagement page (`/business/:id`): health card and stage change (Pulse), request and approve a partner message (Envoy), request and approve an impact story and promote its lesson (Chronicle). Nothing is sent by Envoy, drafts cannot be edited, and there are no client-facing Pulse or Envoy screens ([#96](https://github.com/dssg-nyc/nonprofit-success-ai/issues/96)) |
| Salesforce integration | Written against a local stand-in schema; the live REST adapter is [#95](https://github.com/dssg-nyc/nonprofit-success-ai/issues/95) |
| Volunteer-to-client matching | Not built |

Check the tree before trusting this table; the platform lands one piece at a time. The order of the open work is in [.claude/specs/roadmap.md](.claude/specs/roadmap.md), and the decision record and agent roster in [.claude/specs/design-system.md](.claude/specs/design-system.md).

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 + Vite 8 + TypeScript (SPA, not Next.js) |
| Routing | React Router 7 (`BrowserRouter`) |
| Styling | Tailwind CSS 4 (via `@tailwindcss/vite`); design tokens in the `@theme` block of [src/app/index.css](src/app/index.css) |
| Animation / icons | Motion, lucide-react |
| Auth & database | Supabase: Postgres, Auth (email/password + Google), RLS, Realtime |
| Server | Vercel Functions under [`api/`](api/); every route but `health`, `keepalive` and `scout-poll` (cron) requires a Supabase bearer token |
| Agents | Vercel AI SDK (`ai` + `@ai-sdk/google`, Gemini) behind [`src/model/gateway.ts`](src/model/gateway.ts) |
| Tests | Vitest (unit, and `api/` integration against the local stack), pgTAP for RLS, a heuristic and LLM-judge eval harness in [src/evals/](src/evals/README.md) |
| Hosting | Vercel, https://nonprofit-success-ai-chi.vercel.app (deployed by `.github/workflows/cd.yml` after CI passes) |

## Architecture

### System containers

```mermaid
graph TB
  subgraph Browser
    SPA[Vite SPA<br/>React 19 + TypeScript]
  end
  subgraph Vercel
    API["/api Vercel Functions<br/>server-only model and service keys"]
  end
  subgraph Supabase
    DB[(Postgres + RLS)]
    Auth[Auth]
  end
  LLM[Google Gemini<br/>via Vercel AI SDK]
  SF[Salesforce<br/>people and organizations]
  PP[ProPublica<br/>Nonprofit Explorer]

  SPA -->|supabase-js, anon key + user JWT| DB
  SPA --> Auth
  SPA -->|fetch, bearer token| API
  API -->|caller's JWT, RLS applies| DB
  API -->|model gateway| LLM
  API --> PP
  API -.->|stand-in schema today; REST adapter is #95| SF
```

- **RLS is the authorization boundary.** The SPA reads and writes Supabase directly with the public anon key; Postgres policies decide what each caller can see. Writes that need an approval or an invariant go through `SECURITY DEFINER` functions.
- **`/api` exists for what the browser must not do:** hold model keys, call the model, write the rows a partner may not write (stage changes, agent drafts), and reach Salesforce and ProPublica. No secret reaches the client: only `VITE_`-prefixed variables are bundled, and model and service-role keys are never prefixed.
- **No PII in the app schema.** People and organizations live in Salesforce; Supabase tables hold `salesforce_*_id` references. Locally, `supabase/migrations/reference/salesforce/` is a stand-in schema and seed that is never pushed.

### The five agents

| Agent | Job | Model call? | In this tree |
|---|---|---|---|
| **Scout** | Triage an application into a bucket, confidence and readiness signal | Yes, with a deterministic fallback | `src/agents/scout/`, `/api/route-intake`; no UI caller since #89 |
| **Architect** | 18-question assessment, maturity score, charter and 90-day plan | Scoring is a deterministic rubric; the narrative is model-drafted with a template fallback | `src/agents/architect/`, `/api/architect-plan`; screens in `src/components/architect/` |
| **Pulse** | Per-engagement health verdict, computed on read | No, by design | `src/agents/pulse/`, `/api/pulse-health`; no UI |
| **Envoy** | Draft partner communications | Yes (drafting), always human-approved | `src/agents/envoy/`, `/api/envoy-draft`; no UI, no send path |
| **Chronicle** | Impact stories, gated on a readiness check | Yes, with a deterministic fallback | `src/agents/chronicle/`, `/api/chronicle-draft`; no UI |

The **Contract & Consent gate** is a shared service, not an agent. It is specified ([.claude/specs/platform/services/contract-consent.md](.claude/specs/platform/services/contract-consent.md)) and not built.

```mermaid
graph LR
  P[Client org] -->|applies on the DSSG website| SF[(Salesforce Lead)]
  SF -.->|Lead to Scout: #95| Scout
  Scout -->|bucket + readiness| Staff[Staff review]
  Staff -->|approved, Ready| Architect
  Architect -->|charter + 90-day plan| E[(Engagement)]
  E --> Pulse -->|health signals| Staff
  E --> Envoy -->|drafts, approved by staff| P
  E --> Chronicle -->|impact stories| Public[Published impact]
  Chronicle -.->|what predicted success| Scout
```

Dotted edges are not wired today. Each agent's contract is in [.claude/specs/platform/agents/](.claude/specs/platform/agents/).

### Human-in-the-loop: AI proposes, people decide

> **AI proposes; deterministic code decides; humans authorize; events record; outcomes teach the system.**

- **HITL tiers.** `L2` means high confidence and a Ready signal: the agent acts and the action is reversible. `L3` is everything else: the agent drafts and a human approves before anything reaches a client. The tier is derived server-side in [`src/guardrails/hitl.ts`](src/guardrails/hitl.ts) and omitted from every model output schema, so a model cannot grant itself a tier. Architect, Envoy and Chronicle drafts are saved through `submit_*_draft()` beside a pending L3 approval.
- **Every agent path has a deterministic fallback.** A pure local heuristic produces a usable result when the model call fails (or no model key is set). Failure is signalled, never simulated.
- **The adversarial test.** For any new agent path, ask what state the model could change if it returned adversarial output. The answer must be "none".

### Source layout

Concept layers are flat under `src/`. Dependencies point one way, and lint enforces it:

```
app/, components/  ──┐
                     ├──> agents/ ──> {model, guardrails, observability}
api/               ──┘        │                    │
                              └──> {lib, schemas, types} <──┘
```

Nothing in the agent or shared layers imports from `app/` or `components/`, so `api/` can import agent logic without pulling in React.

```
├── api/                      # Vercel Functions (13 routes on 12 functions) + _helpers; tests in __tests__/; see api/README.md
├── src/
│   ├── app/                  # App.tsx (router, auth state, role), main.tsx, index.css
│   ├── components/           # Screens by feature: admin, architect, auth, business, client, dashboard, layout, learn
│   ├── agents/               # scout, architect, pulse, envoy, chronicle: pure logic + fallbacks, tests in __tests__/
│   ├── model/                # Gateway: the single place a model is called
│   ├── guardrails/           # hitl.ts: server-side tier derivation
│   ├── observability/        # recorder.ts writes agent_runs (service role, server-only); structured logs
│   ├── evals/                # Grading harness, fixtures, targets.yaml; see src/evals/README.md
│   ├── lib/                  # supabase.ts (client), api.ts (postJson, withFallback), journey and lesson helpers
│   ├── schemas/              # Versioned zod wire contracts crossing /api
│   └── types/                # Shared types, barrel at types/index.ts; wire types are inferred from schemas/
├── supabase/                 # config.toml, migrations 0001-0013, pgTAP suite in tests/; see supabase/README.md
├── docs/                     # PRD, system-design record, journey and Salesforce docs
└── .claude/specs/            # Roadmap, design record, agent specs, data and security specs, stack guides
```

### Routing and pages (`src/app/App.tsx`)

`App.tsx` owns the router, header, footer and auth-state listener. There is no demo or offline mode: `src/lib/supabase.ts` throws at startup if `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing. The role (`client` or `admin`) is read from `public.users` through RLS, which returns only the caller's own row; a null role fails closed. Staff land on `/dashboard`, clients on `/journey`.

| Route | Component | Guard |
|---|---|---|
| `/login`, `/reset-password` | `auth/Login`, `auth/ResetPassword` | `/login` redirects home if signed in |
| `/dashboard` | `dashboard/Dashboard` | staff; clients are redirected to `/journey` |
| `/journey`, `/journey/:stepSlug`, `/journey/brief` | `client/ClientJourneyPage`, `ClientJourneyStepPage`, `ProjectBrief` | signed in |
| `/learn` | `learn/PromptLibrary` | signed in (free) |
| `/learn/lessons`, `/learn/:trackId/:lessonId`, `/learn/certificate/:trackId` | `learn/LearnHub`, `LessonPage`, `CertificatePage` | signed in; lessons and certificates need an active membership (staff exempt) |
| `/learn/impact` | `learn/ImpactPage` | staff |
| `/business/:id` | `business/BusinessPortal` | signed in; RLS scopes the rows. Staff also get the Pulse health card, the stage change, and the Envoy and Chronicle panels |
| `/admin/:section?` (`journeys`, `assessments`) | `admin/AdminReview` | staff |
| `/projects` | `architect/OngoingProjects` | staff |
| `/architect/assess/:intakeId`, `/architect/plan/:intakeId` | `architect/ArchitectAssessment`, `ArchitectPlan` | staff |
| `/` | none | redirects to the user's home or `/login` |

`/apply`, `/scout/review`, `/scout/decisions`, `/onboarding` and `/learn/templates` are kept only as redirects, so old links land somewhere sensible.

### Data model and access control

Schema changes live in [supabase/migrations/](supabase/migrations/) (`0001_core` to `0013_journey`; the migration-by-migration summary is in [supabase/README.md](supabase/README.md)). Access control is Postgres row-level security, enabled and forced on every table, ported from the superseded Firestore rules (kept in `supabase/migrations/reference/` as provenance). The full model is in [.claude/specs/db/data-model.md](.claude/specs/db/data-model.md); the invariants and threat model are in [.claude/specs/db/security.md](.claude/specs/db/security.md).

Engagements move through six stages: `initial_meeting → budget_check → data_ethics_committee → scoping → hackathon_ready → membership`. Partners hold no write on `engagements`: stages move only through `POST /api/engagement-transition`, which calls `transition_engagement()` and appends an event to the append-only `engagement_events`. Other examples of the same pattern: `submit_*_draft()` for agent drafts, and staff-only writes on `journey_status`, which the business owner reads.

## Run Locally

**Prerequisites:** Node.js 22 (see `.nvmrc`), and Docker for the local Supabase stack.

1. Install dependencies and the git hooks:
   ```
   npm install
   make hooks      # one-time; requires `brew install pre-commit`
   ```
   The hooks run secret detection (gitleaks), eslint on staged `.ts`/`.tsx` files, and guards against committing `.env` or a server-only key behind a `VITE_` prefix. Nothing autofixes. The full gate (`make gate`: `type-check lint test build`) runs in CI on every PR.
2. Start the database and copy its credentials into `.env`:
   ```
   make db-start   # prints API_URL and ANON_KEY
   ```
   Copy [.env.example](.env.example) to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Both are required; the app throws on startup naming whichever is missing. The agent routes read `GOOGLE_GENERATIVE_AI_API_KEY` (server-only, never `VITE_`); without it every agent path runs its deterministic fallback.
3. Run the app:
   ```
   npm run dev       # the SPA only: no /api
   make dev-api      # vercel dev: serves /api too, against the local stack when it is running
   ```

Other commands: `npm run build`, `npm run preview`, `npm run type-check`, `npm run lint`, `npm run test`, `make db-test` (pgTAP), `make api-test` (`api/` integration tests against the local stack), `npm run eval:grade -- --gate` (heuristic eval gate). See the [Makefile](Makefile) for the rest.
