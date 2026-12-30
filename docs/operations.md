# Operations: restore, monitoring, pausing the agents, incidents

For whoever holds hosted access to the Supabase and Vercel projects. Written 2026-12-30 for
#137, the release gate before the pilot (#100).

**Status: none of the hosted steps below has been run.** They were written from the
repository, without access to the hosted projects. Each section ends with a "Proven" line;
fill it in the first time the step is run, and correct the steps where they were wrong.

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

1. Create a scratch Supabase project in the same region. Name it so nobody mistakes it for
   staging, for example `nonprofit-success-ai-restore-drill`.
2. Copy both connection strings from each project's dashboard (Connect, session pooler)
   into shell variables. Do not write them to a file.

   ```bash
   read -rs PROD_DB_URL && export PROD_DB_URL
   read -rs SCRATCH_DB_URL && export SCRATCH_DB_URL
   ```

3. Dump production into a directory outside the repository. Note the start time.

   ```bash
   mkdir -p ~/restore-drill && cd ~/restore-drill
   npx supabase db dump --db-url "$PROD_DB_URL" -f roles.sql --role-only
   npx supabase db dump --db-url "$PROD_DB_URL" -f schema.sql
   npx supabase db dump --db-url "$PROD_DB_URL" -f data.sql --use-copy --data-only
   ```

4. Restore into the scratch project.

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "$SCRATCH_DB_URL"
   ```

5. Check the result. Row counts must match production for at least these tables, and the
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

6. Clean up: delete the scratch project, then `rm -rf ~/restore-drill` and
   `unset PROD_DB_URL SCRATCH_DB_URL`.

Proven: _not yet. Record the date, who ran it, minutes from dump to verified restore, and
anything that had to change above._

## 2. Monitoring

What exists: every model call writes one `agent_runs` row, and the `agent_run_metrics` view
(0006_views) gives error rate, fallback rate, latency and cost per agent per day. Server
logs are structured JSON with a request id. `cd.yml` polls `/api/health` after each deploy.

What does not exist: log retention beyond Vercel's default, and any alert. Both need hosted
access and a choice of where alerts go.

The daily check, as a query for the Supabase SQL editor (it runs as the owner there, so it
sees every organization):

```sql
select day, agent, runs, errors, fallbacks,
       round(error_rate, 2) as error_rate, round(fallback_rate, 2) as fallback_rate
  from agent_run_metrics
 where day >= current_date - 1 and runs >= 5
   and (error_rate > 0.10 or fallback_rate > 0.30)
 order by day desc, agent;
```

Any row returned is an alert. The thresholds (10% errors, 30% fallbacks, at least five runs)
are a starting proposal, not measured values; set them from the first week of pilot data.

Decisions for the person with hosted access:

- [ ] **Log retention of 30 days or more.** A Vercel log drain to a store that keeps them,
      or a plan that retains them. Record which.
- [ ] **Where the alert goes** (email, Slack) and what runs the query on a schedule. The
      portal is at its limit of 12 serverless functions, so a new `/api` route is not an
      option until the old intake routes are removed; a Supabase scheduled job or an
      outside scheduler is.
- [ ] **Fire it once.** Lower a threshold until the query returns a row, confirm the
      message arrives, and put the threshold back.

Proven: _not yet. Record where logs are kept, where the alert goes, and the date it fired
in a test._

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

Proven: _not yet. Run the model-budget switch once on staging and record what a staff
screen showed._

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
  until 2026-12-30 and now asks for a role. Review the hosted rows once and replace any
  name with the role: `select id, q3_poc from architect_assessments order by created_at;`
- **Account deletion and retention** are listed as open in `docs/pii-inventory.md`.
