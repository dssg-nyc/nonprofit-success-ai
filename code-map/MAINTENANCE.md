# Maintenance proposals

What a maintainer could fix in each service of dssg-nyc: a repository someone runs today. Hackathon repositories are frozen and get none; neither do websites. Generated from `inventory.json` and the services' profiles in this directory; do not edit by hand. [INDEX.md](INDEX.md) lists every repository and what it is.

**Nothing here is filed anywhere.** A person reads the list, decides which proposals are worth an issue and opens it in the repository.

There are two kinds. **From the review** are the improvements each service's profile names: a model read the code in a maintainer's session, every item points at the file it is about, and a person approved the profile. It is one reading of part of the code, not an audit: a maintainer should confirm each item before acting on it. **From the fixed checks** are mechanical: they see file names and the repository's settings, not behaviour, so a repository with a test file passes "Add a first test" whatever that test covers. Failing CI and dependencies with known vulnerabilities are not checked: the map does not read them. "Quiet" is counted back from 2026-12-30, the newest push in the organization.

## By service

| Service | From the review | From the fixed checks |
|---|---|---|
| [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash) | 5 below | Choose a license; Add a CI check; Add a first test; Confirm it still runs, or mark it inactive |
| [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent) | 5 below | Choose a license; Add a CI check; Add a first test |
| [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private) | no profile yet | Add a README; Choose a license; Add a CI check; Add a first test |
| [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private) | no profile yet | Add a description on GitHub; Choose a license; Add a CI check; Add a first test |
| [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai) | 5 below | Choose a license |
| [nonprofit-success-ai](https://github.com/dssg-nyc/nonprofit-success-ai) | 5 below | Choose a license |

20 improvements from reviews and 17 from fixed checks, across 6 services (6 fail at least one check).

## From the review

### [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash)

From its [profile](repos/dssg-volunteer-dash/profile.md). Paths are in that repository.

- Decide whether the two fallback exports belong in a public repository: `data/raw/volunteer_registrations.csv` and `data/raw/eventbrite_participants.csv`. The brief says the tabs they come from carry email addresses and names. If they do, replace them with a small made-up sample of the same columns and remove the originals from the history as well as from the branch.
- Split `src/dssg_dashboard/dashboard.py` into loading, cleaning, measures and layout, then test the measures first. The functions whose names begin compute_ take a table and return numbers, so they can be tested with a ten-row table and no sheet; today a change to a definition can only be checked by opening the page.
- Catch only the errors a sheet can cause. load_input_data and load_google_sheet_tab_with_fallback in `src/dssg_dashboard/dashboard.py` catch every exception, so a mistake in the loading code is reported to the reader as an unreachable sheet and the page quietly shows the old export.
- Pin the versions in `requirements.txt`. It names five packages and no versions, so the host installs whatever is newest on its next rebuild, and a pandas or Streamlit release can change or break the page with no commit here.
- Say on the page how old the figures can be. The sheet is cached for a day (the cache constant at the top of `src/dssg_dashboard/dashboard.py`), and the fallback files carry no date at all.

### [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent)

From its [profile](repos/FOIA-Fluent/profile.md). Paths are in that repository.

- Make sign-in fail closed. `backend/app/middleware/auth.py` treats a missing Supabase address as a laptop and returns one fixed user for every request. Add an explicit development switch to `backend/app/config.py`, and refuse to start when neither it nor the address is set.
- Limit the chat route per caller. `backend/app/routes/chat.py` answers anyone, signed in or not, and each message can run up to five model rounds in `backend/app/services/chat.py`; neither file counts or caps requests. The per-person hourly budget in nonprofit-success-ai is a pattern to copy.
- Add a first test and a workflow, starting with `backend/app/services/deadline_calculator.py`. It is pure date arithmetic that people rely on for a legal deadline, and it has no test. In the same change, work the holidays out by rule or raise an error for a year the list does not cover, so 2028 does not pass silently.
- Take the hourly signals loop out of the web process, or guard it with a lock. `backend/app/main.py` starts it on every start of the application, so a second instance or a restart loop starts a second one; a scheduled job on the host runs it once.
- Bring `README.md` and `docs/cost-analysis.md` back in line with the code: the router count, the prices and the statement on prompt caching.

### [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai)

From its [profile](repos/grantpilot-ai/profile.md). Paths are in that repository.

- Cap funding-scout runs per organisation. `app/api/scout/route.ts` starts a run for any signed-in member with a profile; the only limit is ten requests a minute per network address, and it runs before sign-in is checked. Refuse a new run while one is running, count runs per day or per plan, and store the tokens each run used so the cost is visible. `lib/anthropic/scout/run-scout.ts` already has the usage of every round in hand.
- Close a run that was cut off. `app/api/scout/route.ts` marks a run completed or failed only after the loop ends, and its own comment says the host can stop the function first, which leaves the row as running for ever. Mark runs older than the time limit as failed when runs are listed, or from a scheduled job.
- Limit by person, and decide what happens when the limiter is down. `lib/redis/rate-limiter.ts` keys on an address taken from request headers, falling back to one shared key, and lets every request through when Redis cannot be reached. On the routes that call a model, key on the signed-in user and refuse in production.
- Keep one daily sync. `app/api/cron/route.ts` and `inngest/functions/sync-grants-gov.ts` do the same job with a copied eligibility table. The scheduled route also asks the model for a new summary of every listing on every run, including listings it has already summarised, and skips only the embedding.
- Replace the starter `README.md` with what the product is, how to run it and which services it needs, and move the two audit files out of the top level or date them as history.

### [nonprofit-success-ai](https://github.com/dssg-nyc/nonprofit-success-ai)

From its [profile](repos/nonprofit-success-ai/profile.md). Paths are in that repository.

- Finish moving the application path. `api/route-intake.ts`, `api/scout-approve.ts` and `src/lib/scoutIntake.ts` are tested and called by no screen, they take two of the server functions the hosting plan limits, and two of the three known gaps in `docs/pii-inventory.md` sit on them. Remove them once a website application reaches Scout through `api/scout-poll.ts`, and drop the removed screens' addresses from `src/lib/pageView.ts`.
- Run `api/scout-poll.ts` against a real Salesforce organisation before the pilot. It is the only way an application reaches an agent now, and it has not run against a real one.
- Make a database that is behind the code fail a check. `docs/operations.md` says migrations are applied by hand. Have `api/health.ts` report the newest migration the database holds, and have the deploy in `.github/workflows/cd.yml`, which already polls that route, compare it with the newest file under `supabase/migrations/`.
- Report screen errors somewhere. `src/components/RouteErrorBoundary.tsx` shows a message and reloads once for a missing file, and nothing is sent anywhere, so a screen that breaks for clients is found only when one of them says so.
- Measure the model-judged evals and gate them. `src/evals/targets.yaml` gates the heuristic measures only, so the quality of the drafted prose is not checked on any pull request.

## From the fixed checks

### Add a README

The repository has no README at its top level. Say what it does, who it was built for, how to run it and whether it is still in use.

- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)

### Add a description on GitHub

The repository has no description, so it shows as a bare name in the organization's list and in the code map. One sentence in the repository's About box is enough.

- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)

### Choose a license

There is no license file, so nobody outside the team may reuse the code, another DSSG project included. Add a LICENSE file; the organization's other repositories use MIT.

- [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash)
- [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent)
- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)
- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)
- [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai)
- [nonprofit-success-ai](https://github.com/dssg-nyc/nonprofit-success-ai)

### Add a CI check

There is no workflow under `.github/workflows/`, so nothing runs when a pull request is opened. Start with one job that installs the project and runs its build or its tests.

- [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash)
- [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent)
- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)
- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)

### Add a first test

The code map lists no test file. Start with one test of the part that would cost most if it broke without anyone noticing.

- [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash)
- [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent)
- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)
- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)

### Confirm it still runs, or mark it inactive

Nothing has been pushed for more than 183 days. If it is still in use, say so in the README and name who looks after it. If not, ask for it to be marked inactive in `tools/code-map/repos.yaml` of nonprofit-success-ai.

- [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash), last push 2026-03-30

## Upkeep of the map itself

Fixed in `tools/code-map/repos.yaml` or in a profile session, not in the repository named.

- Status proposed and not confirmed by anyone: [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker), [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash), [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent), [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai).
- Mapped, with no profile yet: [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private), [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private).
- Hackathon repository with no event recorded: [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker), [KAVI-datathon](https://github.com/dssg-nyc/KAVI-datathon), [lescc-hackathon](https://github.com/dssg-nyc/lescc-hackathon), [stop-super-speeders-hackathon](https://github.com/dssg-nyc/stop-super-speeders-hackathon).
- Hackathon repository with no partner recorded: [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker).
