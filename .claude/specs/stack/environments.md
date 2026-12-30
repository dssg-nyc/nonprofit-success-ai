# Environments — local, staging, production

**Status (2026-12-23):** hosted deploys are live. `cd.yml` deploys a preview on every PR
and `--prod` on push to `main`, each only after CI passes, and each is checked against
`/api/health`. Production answers `200 {"ok":true,"supabase":"ok"}`. What is still open on
#27 is listed under "What is missing".

## The three environments

| | Local | Staging (Preview) | Production |
|---|---|---|---|
| **Frontend** | `npm run dev` on :3000 | Vercel Preview — per-PR URL | `nonprofit-success-ai-chi.vercel.app` |
| **Trigger** | you | any pull request | push to `main` |
| **Database** | local Docker stack | **hosted Supabase — staging project** | **hosted Supabase — prod project** |
| **Data** | disposable, `make db-reset` | seeded / test data | real partner data |
| **Vercel scope** | `Development` | `Preview` | `Production` |

Vercel's three scopes are the mechanism — no separate hosting setup is needed. A variable
set to `Preview` reaches every preview deploy; one set to `Production` reaches only `main`.

## Two Supabase projects, not one

**Staging and production must not share a database.** A preview deploy runs unreviewed code
from a branch; pointing it at production means an untested migration or a bad write reaches
real partner data. Two free-tier projects cost nothing.

Name them `nonprofit-success-ai-staging` and `nonprofit-success-ai-prod`. Each has its own
URL and keys, so the same variable names carry different values per Vercel scope:

```
VITE_SUPABASE_URL         Development -> http://127.0.0.1:54321
                          Preview     -> https://<staging-ref>.supabase.co
                          Production  -> https://<prod-ref>.supabase.co
VITE_SUPABASE_ANON_KEY    (the matching anon key per scope)
```

## Migrations across environments

Migrations are append-only once applied. The path is one-directional:

```
local (make db-reset, free to redo)
  -> staging (supabase db push, verify against test data)
    -> production (supabase db push, only after staging proves it)
```

Never push a migration to production that has not run on staging. Linking switches which
project `db push` targets:

```bash
npx supabase link --project-ref <staging-ref>
npx supabase db push
```

## Env inventory

Every variable the code or the workflows read, found by grepping `process.env`,
`import.meta.env`, `secrets.` and `vars.` on 2026-12-23. Values are never written here.
"Vercel" means the project's environment variables, set per scope (Development / Preview /
Production); `.env` is the git-ignored local file (`cp .env.example .env`).

### Runtime: the deployed app

| Variable | Side | Read by | Lives in | Holder |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | client (public) | `src/lib/supabase.ts`; server fallback in `api/_env.ts`, `src/observability/recorder.ts` | Vercel, `.env` | Vercel project owner |
| `VITE_SUPABASE_ANON_KEY` | client (public) | `src/lib/supabase.ts`; server fallback in `api/_env.ts` | Vercel, `.env` | Vercel project owner |
| `VITE_GIVEBUTTER_MEMBERSHIP_URL` | client (public) | `src/components/learn/membership/MembershipButton.tsx` | Vercel, `.env` | Vercel project owner |
| `VITE_OFFICE_HOURS_BOOKING_URL` | client (public) | `src/components/learn/WorkshopsPanel.tsx` | Vercel, `.env` | Vercel project owner |
| `VITE_WORKSHOPS_CALENDAR_EMBED_URL` | client (public) | `src/components/learn/WorkshopsPanel.tsx` | Vercel, `.env` | Vercel project owner |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | server (public values) | `api/_env.ts`; optional, win over the `VITE_` names when set | Vercel (optional), set by `make dev-api` / `make api-test` locally | Vercel project owner |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only, secret** | `src/observability/recorder.ts` (writes `agent_runs`) and `api/_intakeWriter.ts` (files the public intake; without the key `route-intake` answers 503 `intake_unavailable`), nowhere else | Vercel, `.env` | Vercel project owner; issued by the Supabase project owner |
| `GOOGLE_GENERATIVE_AI_API_KEY` | **server only, secret** | `api/_env.ts`, `src/model/gateway.ts`; unset means every agent route uses its deterministic fallback | Vercel, `.env` | Vercel project owner; issued from the Google AI account |
| `CRON_SECRET` | **server only, secret** | `api/keepalive.ts`, `api/scout-poll.ts` (Vercel Cron sends it as the bearer) | Vercel (Production) | Vercel project owner |
| `SALESFORCE_LOGIN_URL`, `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET` | **server only, secret** (the URL is not secret; an https `*.salesforce.com` host or the adapter refuses it) | `api/_salesforce.ts` REST calls, used by `api/scout-poll.ts` (#95). Client-credentials flow: a connected app whose Run As user is the integration user | Vercel (Preview: sandbox; Production: not set until the sandbox proof) | Salesforce admin |
| `MODEL_CALLS_PER_HOUR` | server, not secret | `api/_budget.ts`; optional, has a default | Vercel (optional) | Vercel project owner |
| `MODEL_BUDGET_FAIL_OPEN` | server, not secret | `api/_budget.ts`; `1` lets model calls through when the budget cannot be counted (logged `budget_fail_open`), ignored when `VERCEL_ENV=production`; unset, an uncountable budget is 503 `budget_unavailable` | `.env` (local only) | Ramsey |
| `GATEWAY_MODEL`, `GATEWAY_THINKING_LEVEL`, `GATEWAY_PRICING` | server, not secret | `src/model/gateway.ts`, `src/model/pricing.ts`; optional overrides | Vercel or `.env` (optional) | Ramsey |
| `LOG_LEVEL` | server, not secret | `src/observability/log.ts`; optional | Vercel or `.env` (optional) | Ramsey |

### CI and CD: GitHub Actions

| Name | Kind | Read by | State | Holder |
|---|---|---|---|---|
| `VERCEL_TOKEN` | secret | `cd.yml` deploy and health check | set 2026-08-22, from a personal Vercel scope | repo admin |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | secret | `cd.yml` | set 2026-08-22, same personal scope | repo admin |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | secret, optional | `cd.yml` health check; `vercel curl` mints its own bypass without it | not set | repo admin |
| `DEPLOY_ENABLED` | variable | `cd.yml` `deploy` job condition | `true` since 2026-10-25 | repo admin |
| `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY` | secret | the judge eval job (D28), not yet written | **not set** | repo admin |

CI itself (`ci.yml`) reads no secret: `db-test` and `api-test` run against a local stack
started in the job, with the model mocked.

### Local only

| Variable | Read by | Notes |
|---|---|---|
| `OPENAI_API_KEY` | `src/evals/graders/judges/` | cross-family judge; evals only, never deployed |
| `EVAL_JUDGE_MODEL`, `EVAL_JUDGE_BATCH_SIZE`, `EVAL_JUDGE_CACHE`, `EVAL_LABEL`, `EVAL_RUN`, `EVAL_MODEL_SAMPLES` | `src/evals/`, `Makefile` | eval run knobs |
| `SUPABASE_WORKDIR` | `Makefile` | run the db targets against a copy of `supabase/` |
| `DISABLE_HMR` | `vite.config.ts` | dev server only |
| `PROPUBLICA_LIVE` | `api/__tests__/nonprofits.live.test.ts` | opt-in live shape check, skipped unless set |

No Salesforce credential is read anywhere yet: `api/_salesforce.ts` writes to the local
stand-in schema. The real adapter (#95) will add its own server-only variables to this table.

## What is missing

1. **Model keys in Actions secrets.** Only the three Vercel secrets are set, so the judge
   eval job (D28) cannot run. Needs `GOOGLE_GENERATIVE_AI_API_KEY` and `OPENAI_API_KEY`.
2. **The Vercel account.** Deploys still run from a personal Vercel scope, and the Actions
   secrets were issued from it. #27 asks for a dssg-nyc team project; that is a yes or no
   from Jian. On a yes: create the team project, overwrite the three `VERCEL_*` secrets
   with the team's, revoke the personal token.
3. **Staging and production databases.** Not confirmed here whether Preview and Production
   point at two separate Supabase projects, as "Two Supabase projects, not one" requires.
   Check the Vercel project's `VITE_SUPABASE_URL` per scope before real partner data lands.
4. **Auth redirect URLs** must be registered per environment: preview URLs change per PR,
   so the Supabase project behind Preview needs them in Authentication -> URL Configuration.

How deploys run: `cd.yml` deploys from the workflow, not Vercel's Git integration
(disabled: Settings -> Git -> Ignored Build Step). It calls `ci.yml` as a reusable workflow
and deploys only after it passes, using the Vercel CLI pinned in `package.json`
(`npx vercel`, never a global `latest`). `gh variable set DEPLOY_ENABLED --body false`
stops deploys without a code change.
