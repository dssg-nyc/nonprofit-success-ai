# Operations: restore, monitoring, pausing the agents, incidents

For whoever holds hosted access to the Supabase and Vercel projects. Written 2026-12-30 for
#137, the release gate before the pilot (#100).

**Status: the restore drill has been run once (section 1). The alert is built and has not
fired yet (section 2). Sections 3 and 4 are unproven.** Each section ends with a "Proven"
line; fill it in the first time the step is run, and correct the steps where they were wrong.

**Migrations are applied by hand.** `cd.yml` deploys code only, so the hosted database can
fall behind the repository without anything failing. After every merge that adds a
migration, run `npx supabase migration list --linked` and confirm the local and remote
columns match; apply what is missing with `npx supabase db push --linked`.

Environment names and variables are in `.claude/specs/stack/environments.md`. That file
still lists one open check that matters here: whether Preview and Production point at two
separate Supabase projects. Confirm it before the restore drill.

## 1. Restore drill

Goal: prove once that the production database can be rebuilt somewhere else, and know how
long it takes.

The drill uses a dump and a scratch project, so it works on any Supabase plan. If the
project is on a paid plan, also note in "Proven" whether the dashboard's daily backups are
on, since restoring from those is faster.

**The dump contains personal data** (sign-in emails in `auth.users`, and free text). Keep it
out of the repository and off shared drives, and delete it when the drill ends.

The target must be a Supabase database on the same Postgres version as production or newer.
A plain Postgres container does not work (the schema needs Supabase's `auth` functions), and
an older Supabase image rejects the dump. A blank local Supabase stack is enough and costs
nothing; a scratch hosted project also works.

1. Dump production into a directory outside the repository. Note the start time. With the
   repository linked (`npx supabase link`), no connection string is needed:

   ```bash
   mkdir -p ~/restore-drill && cd ~/restore-drill
   npx supabase db dump --linked -f roles.sql --role-only
   npx supabase db dump --linked -f schema.sql
   npx supabase db dump --linked -f data.sql --use-copy --data-only
   ```

2. Start a blank stack on its own ports, pinned to production's Postgres version (shown by
   `npx supabase projects list`), so it does not collide with the development stack:

   ```bash
   mkdir scratch && cd scratch && npx supabase init
   # in supabase/config.toml: a new project_id, and ports moved off 54321-54329
   echo "17.12.0.002" > supabase/.temp/postgres-version   # production's version
   npx supabase start
   ```

3. Restore. Three things differ from Supabase's published steps:
   - `roles.sql` alters `supabase_admin`, which `postgres` may not do. Drop that line.
   - Load roles and schema as `postgres`.
   - Load the data as `supabase_admin`, because the dump writes one storage table that
     `postgres` may not. On a hosted scratch project there is no `supabase_admin` login;
     remove the `storage.buckets_vectors` block from `data.sql` there instead.

   ```bash
   grep -v 'ALTER ROLE "supabase_admin"' roles.sql > roles.clean.sql
   psql -v ON_ERROR_STOP=1 -f roles.clean.sql -f schema.sql "$SCRATCH_URL"
   psql -v ON_ERROR_STOP=1 --single-transaction \
     -c 'SET session_replication_role = replica' -f data.sql "$SCRATCH_ADMIN_URL"
   ```

4. Check the result. Row counts must match production for at least these tables, and the
   migration list must end at the same version:

   ```sql
   select 'users' as t, count(*) from public.users
   union all select 'businesses', count(*) from public.businesses
   union all select 'engagements', count(*) from public.engagements
   union all select 'approvals', count(*) from public.approvals
   union all select 'agent_runs', count(*) from public.agent_runs
   union all select 'auth.users', count(*) from auth.users;

   select max(version) from supabase_migrations.schema_migrations;
   ```

   Production's side of the comparison: `npx supabase db query --linked --read-only "<sql>"`.

5. Clean up: `npx supabase stop --no-backup` in the scratch directory (or delete the scratch
   project), then `rm -rf ~/restore-drill`.

Proven: 2026-12-30, by a maintainer, into a blank local Supabase stack on production's
Postgres version (17.12). Dump 1 min 47 s, restore about 1 s, verified within 10 minutes of
starting. Compared and identical: `auth.users`, `auth.identities`, `public.users`,
`feedback_responses`, `volunteer_teams`, `volunteer_team_members`, `storage.objects`, the
five tables above, and the counts of public tables, policies and functions. The database
was nearly empty (no businesses, engagements or agent runs yet), so the timing says little
about a full one: repeat the drill after the pilot's first month. Not checked: whether the
dashboard's daily backups are on, and file contents in Storage (the dump carries the
`storage.objects` rows, not the files).

## 2. Monitoring

What exists: every model call writes one `agent_runs` row, and the `agent_run_metrics` view
(0006_views) gives error rate, fallback rate, latency and cost per agent per day. Server
logs are structured JSON with a request id. `cd.yml` polls `/api/health` after each deploy.

**The alert.** `agent_alert_status()` (0020_agent_alert) answers one question: over the
last 24 hours, is any agent with at least five runs over 10% errors or 30% fallbacks? It
returns a status and agent names only, and only the service role may call it. `/api/keepalive`
(cron secret required) includes the answer as `agents`. A GitHub workflow,
`.github/workflows/agent-alert.yml`, calls that route every day at 09:30 UTC; on an alert it
opens an issue labelled `agent-alert` (or comments on the open one) and fails the run, so
repository watchers get GitHub's email. If the route cannot be reached or gives no status,
the run fails with "nothing was checked" and does not report green.

The thresholds are a starting proposal, not measured values; set them from the first week
of pilot data by editing the function in a new migration.

Setup, once, by someone with hosted access:

- [ ] Apply `0020_agent_alert` to the hosted database.
- [x] GitHub repository secret `CRON_SECRET`, the same value Vercel Production holds. *(2026-12-30)*
- [ ] GitHub repository variable `PORTAL_URL`, the production address.
- [x] *(2026-12-30)* **Fire it once:** Actions, "agent-alert", Run workflow, tick "simulate". Confirm the
      issue appears and the email arrives, then close the issue.

To look at the numbers behind an alert, in the Supabase SQL editor:

```sql
select day, agent, runs, errors, fallbacks,
       round(error_rate, 2) as error_rate, round(fallback_rate, 2) as fallback_rate
  from agent_run_metrics
 where day >= current_date - 1
 order by day desc, agent;
```

**Log retention.** The agent record that matters, one row per run with status, fallback,
latency and cost, is in `agent_runs` in the database and is kept until deleted, so it meets
"30 days or more" without a log store. Vercel's request logs (request ids, route errors)
are kept only for the plan's default, which is short on Hobby.

- [ ] Decide whether request logs also need 30 days. If yes: a paid Vercel plan or a log
      drain. Record which.

Proven: 2026-12-30. A run with "simulate" opened an `agent-alert` issue, failed the run and
GitHub's email arrived. `CRON_SECRET` is set in GitHub and Vercel (rotated that day). The
first real run found that `/api/keepalive` had always answered 503, because it treated
Postgres refusing the anon role as a failure; fixed the same day.

## 3. Pausing the agents

Every agent path has a deterministic fallback, so pausing the model does not take the
portal down: routes answer from the fallback or refuse the draft, and nothing is sent to a
model.

Use the first switch that fits. Each is reversible.

| Switch | Effect | How | Undo |
|---|---|---|---|
| Model budget | Signed-in model routes answer 429 `model_budget_exceeded` after one call that UTC day. Takes effect at once, no deploy. Does not stop the daily Lead poll, which has no signed-in caller | Supabase SQL editor: `update model_budget_settings set global_daily_cap = 1;` | `update model_budget_settings set global_daily_cap = 2000;` |
| Model key | Every agent route, and the Lead poll, uses its fallback. Needs a redeploy to take effect | Vercel, Production: remove `GOOGLE_GENERATIVE_AI_API_KEY`, then redeploy | Add the key back, redeploy |
| Salesforce credentials | The Lead poll answers 503 and writes nothing to Salesforce | Vercel, Production: remove `SALESFORCE_CLIENT_ID`, redeploy | Add it back, redeploy |
| Deploys | No new code reaches preview or production | `gh variable set DEPLOY_ENABLED --body false` | `--body true` |

After pausing, confirm it: `agent_runs` shows no new rows with a model status for the
paused path, and `/api/health` still answers 200.

Proven: _not yet. The model-budget switch needs `model_budget_settings` (0018_hardening);
confirm the table exists on hosted before relying on it, and use the model-key switch if
not. Run the budget switch once on staging and record what a staff screen showed._

## 4. If data is exposed

An incident here means: personal data reached someone who should not have it (another
partner, a model provider beyond what `docs/pii-inventory.md` lists, a public page or a
log), or a secret reached the browser or the repository.

**Who is contacted.** Names are not kept in this public repository. The current people are
in the team's private channel; the roles are:

| Role | Does |
|---|---|
| Incident lead: _to be named_ | Decides what is switched off, keeps the timeline, speaks for the team |
| Hosted access holder: _to be named_ | Runs the switches below; the only person who needs production access |
| Partner contact: _to be named_ | Tells the affected partner what happened, in plain words, once the facts are known |

**First hour, in order:**

1. Stop the leak. For a model or agent path, use section 3. For a leaked key, rotate it at
   the provider first, then in Vercel and GitHub Actions, then redeploy. For a wrong access
   rule, stop deploys and revert the migration on staging before production.
2. Write down what is known: what data, whose, since when, how it was found. Use request
   ids from the logs; do not paste the data itself into chat or an issue.
3. Keep the evidence. Do not delete rows or logs until the incident lead says so.
4. Tell the partner contact. Partners hear it from DSSG, not from a third party.
5. Open a private note for the follow-up. A public GitHub issue is written only after the
   leak is closed, and without personal data.

**Afterwards:** a short written review within a week: what happened, what was switched off
and when, what changes so it cannot recur, and whether `docs/pii-inventory.md` needs a new
row.

Open: _the three names, and whether any partner agreement or funder requires notice within
a fixed time._

## After the pilot gate

- **Older point-of-contact answers.** `architect_assessments.q3_poc` asked for a person
  until 2026-12-30 and now asks for a role. Checked on hosted 2026-12-30: the table had no
  rows, so there was nothing to replace.
- **Account deletion and retention** are listed as open in `docs/pii-inventory.md`.
