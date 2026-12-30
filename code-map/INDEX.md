# What dssg-nyc has built

Every repository in the [dssg-nyc](https://github.com/dssg-nyc) organization: 23 in all, 8 of them private. Generated from `inventory.json` in this directory; do not edit by hand.

- **Active**: someone runs it or is still building it.
- **Hackathon**: built in one event and frozen. Read it for how the problem was solved.
- **Inactive**: no code, only a README, or replaced. Listed so nobody goes looking twice.

Language shares count lines of code, with notebook outputs left out. A repository with no code map yet shows GitHub's shares, which count bytes.
Work shares count the same lines, with tests and documentation left out: `ai`, `data prep`, `backend`, `frontend` and `infra`, set by the rules in `tools/code-map/rules/classify.yaml`. A file whose imports make it two kinds at once, such as a dashboard that prepares its own data, has its lines split evenly between them. Each file's labels and the rule that set them are in `files.jsonl` (`work`, `also`, `rule`).
A private repository's link opens only for organization members.

## How to read the code map

Each active and hackathon repository has a directory under `repos/` with three files, one JSON record per line. A repository that only receives another's code has none.

- `files.jsonl`: every file, with its language and lines of code. Data files are listed by path and format and were never opened. Secret files and generated code are not listed.
- `symbols.jsonl`: functions, classes, methods, types, exported constants, notebook headings (`section`), routes (`route`) and database tables (`table`), each with its file and lines. Signatures carry no default values.
- `edges.jsonl`: `import` edges to a file in the repository (`to_file`) or an outside package (`to_package`), and `call` edges from one symbol to another.

A repository with a `Profile` link also has `profile.md`: what it does, its stack and what can be borrowed from it, each claim with the file that shows it. A profile is drafted by a model from the code and approved by a person before it is linked here.

Which repositories use Supabase, Streamlit, a map library or a model SDK is in [TECH.md](TECH.md), one row per technology. For a package it does not name, search `edges.jsonl` across `repos/` for its `to_package`. To see how a route or function is built, find it in `symbols.jsonl` and follow its `call` edges. What each repository lacks (a README, a license, a CI check, a test) is in [MAINTENANCE.md](MAINTENANCE.md).

## Active

| Repository | Kind | Last push | Languages | Work | What |
|---|---|---|---|---|---|
| [nonprofit-success-ai](https://github.com/dssg-nyc/nonprofit-success-ai) | service | 2026-12-30 | typescript 71%, sql 21%, html 6% | frontend 34%, backend 33%, ai 30% | For Data Diplomats Project Management [Code map](repos/nonprofit-success-ai/) [Profile](repos/nonprofit-success-ai/profile.md) [Live](https://nonprofit-success-ai-chi.vercel.app) |
| [datadiplomats-website](https://github.com/dssg-nyc/datadiplomats-website) | website | 2026-12-30 | javascript 43%, css 39%, html 18% | frontend 98%, infra 2% | website for datadiplomats.org [Code map](repos/datadiplomats-website/) [Profile](repos/datadiplomats-website/profile.md) [Live](https://www.datadiplomats.org/) |
| [dssg-nyc.github.io](https://github.com/dssg-nyc/dssg-nyc.github.io) | website | 2026-12-28 | css 52%, javascript 47% | frontend 99%, infra 1% | [Code map](repos/dssg-nyc.github.io/) [Profile](repos/dssg-nyc.github.io/profile.md) |
| [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private) | service | 2026-11-17 | shell 100% | ai 82%, infra 18% | [Code map](repos/grant-fundraising-ai/) |
| [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private) | service | 2026-11-07 | typescript 98%, css 2% | frontend 83%, ai 8%, backend 8% | monitoring highway safety and policy for family for safestreets Built for Families for Safe Streets. [Code map](repos/fss-superspeeder-policy-tracker/) |
| [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai) | service | 2026-10-30 | typescript 93%, sql 6% | frontend 49%, backend 28%, ai 15% | ai agent for grant search and draft [Code map](repos/grantpilot-ai/) [Profile](repos/grantpilot-ai/profile.md) Status proposed, not yet confirmed. |
| [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent) | service | 2026-08-19 | typescript 40%, python 31%, css 28% | frontend 68%, backend 24%, ai 6% | An civic AI that automates retrieving existing Freedom of Information Act (FOIA) documents from a selection of US gov agencies. [Code map](repos/FOIA-Fluent/) [Profile](repos/FOIA-Fluent/profile.md) Status proposed, not yet confirmed. |
| [nonprofit-success-portal](https://github.com/dssg-nyc/nonprofit-success-portal) (private) | service | 2026-05-05 | TypeScript 95%, CSS 4% |  | help track nonprofit success Receives its code from `nonprofit-success-ai`; see that entry. |
| [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash) | service | 2026-03-30 | python 100% | data prep 48%, frontend 48%, infra 3% | DSSG NYC Volunteer Impact Dashboard - an internal-facing Streamlit dashboard to track and visualize DSSG’s volunteer growth, event participation, and estimated impact. [Code map](repos/dssg-volunteer-dash/) [Profile](repos/dssg-volunteer-dash/profile.md) [Live](https://dssg-volunteer.streamlit.app/) Status proposed, not yet confirmed. |

## Hackathon

| Repository | Last push | Languages | Work | What |
|---|---|---|---|---|
| [lescc-hackathon](https://github.com/dssg-nyc/lescc-hackathon) | 2026-12-04 | typescript 46%, python 19%, notebook 18% | frontend 58%, data prep 34%, infra 7% | Built for Lower East Side Cultural Center. [Code map](repos/lescc-hackathon/) [Profile](repos/lescc-hackathon/profile.md) [Live](https://lescc-hackathon.vercel.app) |
| [KAVI-datathon](https://github.com/dssg-nyc/KAVI-datathon) | 2026-11-12 | python 60%, javascript 22%, html 7% | data prep 62%, frontend 24%, backend 11% | for international hackathon event october 23-25 Built for KAVI Brooklyn. [Code map](repos/KAVI-datathon/) [Profile](repos/KAVI-datathon/profile.md) |
| [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker) | 2026-07-18 | typescript 98%, javascript 2% | frontend 69%, data prep 10%, backend 8% | Tracks active zoning and land use applications [Code map](repos/DSSG-nyc-zaptracker/) [Profile](repos/DSSG-nyc-zaptracker/profile.md) [Live](https://dssg-nyc-zaptracker.vercel.app) Status proposed, not yet confirmed. |
| [stop-super-speeders-hackathon](https://github.com/dssg-nyc/stop-super-speeders-hackathon) | 2025-12-11 | notebook 99%, sql 1% | data prep 93%, infra 7% | building a public transportation alert system for New York State and city DMVs to alert super speeders Built for Families for Safe Streets. [Code map](repos/stop-super-speeders-hackathon/) [Profile](repos/stop-super-speeders-hackathon/profile.md) |

## Inactive

| Repository | Last push | Why | What |
|---|---|---|---|
| [data-journalism](https://github.com/dssg-nyc/data-journalism) (private) | 2026-12-30 | README only | principles, design, and app |
| [content-generation-skills](https://github.com/dssg-nyc/content-generation-skills) (private) | 2026-12-11 | no commits |  |
| [claude-academy-courses](https://github.com/dssg-nyc/claude-academy-courses) | 2026-11-06 | README only | journey to maser claude |
| [task-tracker](https://github.com/dssg-nyc/task-tracker) (private) | 2026-09-20 | no commits | monitoring tasks completion |
| [project-mgmt-ai](https://github.com/dssg-nyc/project-mgmt-ai) (private) | 2026-08-20 | README only; work moved to `nonprofit-success-ai` |  |
| [Climate-Innovation-2026](https://github.com/dssg-nyc/Climate-Innovation-2026) | 2026-07-25 | README only |  |
| [volunteer-engagement-ai](https://github.com/dssg-nyc/volunteer-engagement-ai) (private) | 2026-02-20 | README only; work moved to `nonprofit-success-ai` |  |
| [leadership-onboarding](https://github.com/dssg-nyc/leadership-onboarding) | 2026-02-14 | README only | resources for DSSG NYC data ambassadors and core team |
| [GIVE-nourishAI-hackathon](https://github.com/dssg-nyc/GIVE-nourishAI-hackathon) | 2025-10-31 | no code |  |
| [email-template](https://github.com/dssg-nyc/email-template) | 2025-10-11 | no code | use for emailing volunteers and nonprofts, integrated with N8N |
