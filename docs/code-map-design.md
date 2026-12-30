# Code map of DSSG-NYC's repositories: design for review

Issue #141, Phase 0. This is a proposal. Nothing in it is built, and Phases 1 to 4 start only
after the decisions in section 2 are answered. Written 2026-12-30.

Reviewers: @jyr-ai (organization owner; owner of the course and sprint pages), Tony (portal UI),
Ramsey (indexer).

## 1. What this is

A hackathon volunteer at kickoff should be able to ask "has anyone here already scraped this,
mapped this, or built an agent for this?" and get an answer with a link to the code. Today the
answer lives in the heads of a few people.

The code map is a set of generated files that describe every repository in the organization:
what it is, what it is made of, what kind of work it holds, and what can be borrowed from it.
It works as the organization's memory of its own code. A person reads it as a page; a
volunteer's coding assistant reads the same files. There is no chat, no database and no
embeddings (issue #141, "Not in this issue").

This doc covers the first four phases of the issue:

| Phase | Produces | Uses a model |
|---|---|---|
| 1. Inventory | One file listing every repository | No |
| 2. Code map | Files, symbols, imports, routes and tables per repository | No |
| 3. Classification | A kind-of-work label per file, rolled up to shares per repository | No |
| 4. Profiles | A short written profile per repository, reviewed by a person | Yes |

Phases 5 to 7 (the technology table and outside references, the project template, the weekly
refresh) are planned in section 9, which was written after Phase 4. The technology table is
built; the rest of section 9 says what can be built now and what waits on a decision.

### The test for "done"

The code map is useful if these questions can be answered from its files alone, by a person or
by an assistant that has been given only `INDEX.md`:

1. What has DSSG-NYC built, and which of it is still running?
2. Which repositories use Supabase? Streamlit? A map library?
3. Has anyone written a scraper or a data pipeline for New York City open data?
4. Which projects call a model, and through which SDK?
5. What stack did past hackathon teams choose for a dashboard?
6. I need a login flow with row-level security. Where is one I can copy?
7. Which repository was built for a given event or partner?
8. Which repositories are mostly notebooks, and which are deployable apps?

Phase 1 answers question 1. Phases 2 and 3 answer 2, 4, 5 and 8. Phase 4 answers 3, 6 and 7.
These eight questions are the acceptance check at the end of Phase 4.

## 2. Decisions

### Settled on 2026-12-30

| Decision | Answer |
|---|---|
| Public and private repositories | Both are indexed, in the same phases and under the same rules, and their output is committed together in this repository. The rule that matters is section 7: no personal data, no data rows, no secrets |
| What starts now | Phases 1 to 3, which use no model. Phase 4 (profiles) starts after their output has been read |
| Output format | As in section 5 |
| Status of a repository | Three values: active, hackathon, inactive (section 4) |
| No code, or only a README | Inactive: listed, not indexed |
| How profiles are written | In a Claude Code session run by a maintainer, not by an API key in an Action. At most 25 files read per repository |

### Recommendations and where each stands

Ramsey has confirmed every recommendation below. The ones marked "needs @jyr-ai" are an
organization owner's to make and are not settled until he answers.

| # | Decision | Recommendation | Who decides | Needed before | State |
|---|---|---|---|---|---|
| 1 | Where the indexer lives | In this repository, as a tool that a GitHub Action runs, not as a server function. Section 3 gives the reasons and the costs | Reviewers | Phase 1 | Confirmed 2026-12-30 |
| 2 | Where the output for private repositories is kept | In this repository, with the rest. This repository is public, so the file paths, function names, routes and table names of private repositories become public. That is structure, not personal data, and section 7 keeps data, secrets and people out of it. The source code itself stays private | Ramsey | Phase 1 | Decided 2026-12-30. @jyr-ai sees this at review, before any file for a private repository is committed |
| 3 | Organization access | A GitHub App installed on the organization with read-only access to contents and metadata. It is not tied to one person's account and its tokens expire within the hour. A personal token is the fallback. Until it exists, a maintainer who can already read the private repositories runs the indexer on their own machine | @jyr-ai creates it | Phase 7; not blocking Phases 1 to 4 | Needs @jyr-ai |
| 4 | Status and kind of each repository | Set by hand in `repos.yaml`, changed by pull request, approved by an organization owner. Section 4 has a first proposal to correct | @jyr-ai | Phase 1 | Proposal confirmed by Ramsey 2026-12-30; needs @jyr-ai |
| 5 | Roadmap | Leave D30 dropped and add a new entry. Section 10 has the full reasoning and the proposed text | Ramsey | Phase 1 | Confirmed 2026-12-30; edit made when this doc is approved |
| 6 | Profiles of private repositories | Written the same way as the public ones: in a maintainer's session, so the source is read by Claude under that maintainer's account, with the skip list applied. The issue asks Phase 0 to confirm this is acceptable | @jyr-ai | Phase 4 | Confirmed by Ramsey 2026-12-30; needs @jyr-ai |
| 7 | Who reviews profiles | The repository's maintainer where there is one, otherwise Ramsey. A profile is not published until a person has approved its pull request | Reviewers | Phase 4 | Confirmed 2026-12-30 |
| 8 | Where volunteers see it | First on GitHub, as `INDEX.md`. A portal page beside the Prompt Library is a separate issue after Phase 4 (section 8). Any link from the sprint page is agreed with @jyr-ai first | @jyr-ai, Tony | After Phase 4 | Needs @jyr-ai and Tony |
| 9 | Graph or table | A table. With 22 repositories a sortable table answers every question in section 1, and the files already hold what a graph would need | Reviewers | Phase 5 | Confirmed 2026-12-30 |
| 10 | Outside references; maintenance issues; archiving inactive repositories; developer learning | Deferred with their phases. Nothing in Phases 1 to 4 depends on them | @jyr-ai | Phases 5 to 7 | Deferred |

## 3. Where it lives and how it runs

**Inside this repository, as a tool and not a service.** The earlier draft proposed a
repository of its own. The recommendation is now to keep it here:

```
tools/code-map/                  the indexer (Python, managed with uv), its tests,
                                 repos.yaml and rules/
code-map/                        the generated files, public and private repositories alike
.claude/skills/repo-profile/     the skill a maintainer runs to draft a profile
```

Why here:

- One place for the issue, the roadmap entry, the review and the CI, and no new repository
  to create and look after.
- The portal page (section 8) reads the generated files straight from the repository at
  build time.
- The person who maintains the indexer already works here.

What it costs:

- **A second language in a TypeScript repository.** CI gains one Python job that runs only
  when `tools/code-map/` or `code-map/` changes. `make gate` and the four existing jobs are
  untouched.
- **Generated files in the portal's history,** a few megabytes, changing with each refresh.
- **It cannot be a server function.** The portal is at its limit of 12 functions, the
  indexer is Python, and it works by cloning repositories, which a request handler should
  not do. It runs from a maintainer's machine or a GitHub Action and commits files. If it
  ever needs to answer queries live, that is the read-only MCP server (D34), a separate
  decision.

The alternative, a separate `dssg-nyc/code-map` repository, avoids the first two costs and
adds a repository to maintain. Moving later is cheap either way: the tool is one directory
and the output is one directory.

**Ported from librarian, not depending on it.** The working indexer is in
[librarian](https://github.com/ramseywise/librarian) (`src/librarian/tools/codemap/`, MIT
licence). The parser and indexer are copied in with attribution instead of installed as a
dependency: librarian is a personal repository with a much larger scope, and the
organization's tooling should not break when it changes. The language registry keeps the
same shape, so a grammar added on either side can be copied to the other.

**No database.** librarian resolves imports and calls with SQL over a local DuckDB file. The
port resolves them in memory, one repository at a time, because the largest repository has
under 2,000 symbols; that leaves the tool with one dependency fewer. What is published is
plain JSON, so a reader needs no database either.

**One output for every repository.** Each entry records the repository's visibility, taken
from the GitHub API. A link to a private repository works only for organization members.

**Run by hand until Phase 7.** For Phases 1 to 4 a maintainer runs the indexer locally and
opens a pull request with the changed files. The weekly Action is Phase 7.

## 4. What the organization looks like today

Measured from the GitHub API on 2026-12-30. This is also a preview of the Phase 1 output.

- 22 repositories: 15 public, 7 private. None is archived and none is marked as a template.
- Two fields in the API look like "has code" and are not. `size` is 0 for a repository that
  holds about 120 kB of TypeScript, and the detected language is empty for at least one
  repository that holds a full application. Section 6 defines "has code" from the file
  listing instead.

### Status

Status decides what the indexer does with a repository.

| Status | Meaning | What it gets |
|---|---|---|
| Active | Someone runs it or is still building it | Full code map, classification, a profile. A service also gets the maintenance checks of Phase 7 |
| Hackathon | Built in one event and frozen. Often notebooks and a static page more than an application, and that is expected. Its value is how the problem was solved | Full code map and classification, indexed once, and a profile written around the problem, the data and the approach (section 6, Phase 4). No maintenance checks |
| Inactive | No code, only a README, never started, or replaced by another repository | One line in the inventory with the reason and, where there is one, the replacement. Not indexed |

This replaces the issue's active, inactive and empty. "Empty" becomes inactive with the
reason "no code yet", and moves to active on its own when code appears. Hackathon moves from
a kind to a status, because it changes how a repository is indexed and profiled.

**Kind** is now only for active repositories and says what the thing is: `service`,
`website`, `learning_material` or `template`.

### The 15 public repositories, proposed

Each proposal is from the repository's top-level files, description and deployment link.
Nobody has confirmed them.

| Repository | Last push | Proposed | Why |
|---|---|---|---|
| `nonprofit-success-ai` | 2026-12-30 | Active, service | This portal; deployed and changing daily |
| `datadiplomats-website` | 2026-12-30 | Active, website | Serves datadiplomats.org |
| `dssg-nyc.github.io` | 2026-12-28 | Active, website | The organization's site, with its own domain |
| `grantpilot-ai` | 2026-10-30 | Active, service; to confirm | A full Next.js application with tests, background jobs, error reporting and a deploy guide. Confirm someone still runs it |
| `FOIA-Fluent` | 2026-08-19 | Active, service; to confirm | Separate backend and frontend with deploy configuration. Quiet since August; confirm it is still run |
| `dssg-volunteer-dash` | 2026-03-30 | Active, service; to confirm | A Streamlit dashboard with a public link. Quiet since March; if nobody uses it, hackathon or inactive |
| `lescc-hackathon` | 2026-12-04 | Hackathon | Notebooks, scripts and a deployed app from one event |
| `KAVI-datathon` | 2026-11-12 | Hackathon | Notebooks, a Python core, an app and a database schema from one event |
| `stop-super-speeders-hackathon` | 2025-12-11 | Hackathon | Notebooks and seed data from one event |
| `GIVE-nourishAI-hackathon` | 2025-10-31 | Hackathon; to confirm | Two team folders, a deliverables document and a spreadsheet. If the team folders hold no code it is inactive |
| `DSSG-nyc-zaptracker` | 2026-07-18 | Hackathon; to confirm | Created and last pushed on the same day, with a deployed page. Built once and not touched since |
| `Climate-Innovation-2026` | 2026-07-25 | Inactive | README only |
| `leadership-onboarding` | 2026-02-14 | Inactive | README only. Still listed, so a reference page can link to it |
| `claude-academy-courses` | 2026-11-06 | Inactive | README only: a plan pointing to outside courses. Still listed |
| `email-template` | 2025-10-11 | Inactive; to confirm | A README and one template file, no code |

### The seven private repositories, proposed

They are in the code map on the same terms (decision 2).

| Repository | Last push | Proposed | Why |
|---|---|---|---|
| `grant-fundraising-ai` | 2026-11-17 | Active, service | In use |
| `fss-superspeeder-policy-tracker` | 2026-11-07 | Active, service | In use, for a partner |
| `nonprofit-success-portal` | 2026-05-05 | Active, service; `pushed_from` this portal | The repository this portal's code is pushed into. GitHub shows no push since May, to check |
| `volunteer-engagement-ai` | 2026-02-20 | Inactive | README only |
| `project-mgmt-ai` | 2026-08-20 | Inactive | README only |
| `task-tracker` | 2026-09-20 | Inactive | No commits |
| `content-generation-skills` | 2026-12-11 | Inactive | No commits |

A repository that receives its code from another one, such as a deployment target, is
recorded with `pushed_from` naming the source. It is listed as active and is not indexed a
second time; its entry points to the source's code map.

## 5. Output format

### Layout

```
tools/code-map/
  repos.yaml                     status, kind, partner and event, set by hand
  rules/classify.yaml            the classification rules (Phase 3)
  rules/skip.yaml                files never read (section 7)
code-map/
  INDEX.md                       one page for people and assistants: a table of every repository
  inventory.json                 Phase 1, with Phase 3 shares added per repository
  repos/<name>/
    files.jsonl                  Phase 2 and 3: one line per file
    symbols.jsonl                Phase 2: one line per function, class, type or notebook section
    edges.jsonl                  Phase 2: imports and calls
    profile.md                   Phase 4, only once reviewed
```

### Rules for every generated file

- **Deterministic.** Lines are sorted and no file carries a "generated at" time. Indexing the
  same commit twice gives the same bytes, so a pull request shows only real changes. A test
  checks this.
- **One record per line** in the three `.jsonl` files, so a diff reads line by line.
- **Versioned.** `inventory.json` carries `schema_version`. A change that removes or renames
  a field raises it.
- **Pinned to a commit.** Each repository's entry records the commit that was indexed.
- **Inactive repositories** appear in `inventory.json` and `INDEX.md` with their reason and
  have no directory under `repos/`.

### `inventory.json`

One entry per repository. Fields marked with a phase are absent until that phase runs.

```json
{
  "schema_version": 1,
  "repos": [
    {
      "name": "lescc-hackathon",
      "url": "https://github.com/dssg-nyc/lescc-hackathon",
      "visibility": "public",
      "description": "",
      "default_branch": "main",
      "indexed_commit": "<sha>",
      "pushed_at": "2026-12-04",
      "archived": false,
      "is_template": false,
      "license": null,
      "has_code": true,
      "languages_github": { "Jupyter Notebook": 0.98, "TypeScript": 0.01 },
      "status": "hackathon",
      "kind": null,
      "status_source": "repos.yaml",
      "pushed_from": null,
      "inactive_reason": null,
      "replaced_by": null,
      "partner": null,
      "event": null,
      "languages_code_lines": { "…": "Phase 2" },
      "work": { "data_prep": 0.0, "frontend": 0.0, "ai": 0.0, "backend": 0.0, "infra": 0.0 },
      "unclassified": 0.0,
      "profile": null
    }
  ]
}
```

The values under `work` are placeholders, not measurements.

`status` is one of `active`, `hackathon`, `inactive`. `kind` is set for active repositories
only: `service`, `website`, `learning_material` or `template`. `status_source` is
`repos.yaml`, or `rule` when the indexer set inactive itself because it found no code, or
`manifest` once a repository carries the template's manifest file (Phase 6). The manifest
wins over `repos.yaml`, and `repos.yaml` wins over the rule.

`languages_github` is GitHub's own figure, which counts bytes. Notebooks store their outputs
in the file, so a hackathon repository can read as 98% notebook while also holding
TypeScript and Python. That is normal for a hackathon and nothing to fix. It only means a
volunteer filtering by language would miss the rest, so `languages_code_lines` gives a
second share by lines of code with outputs left out.

### Per-repository files

The examples below show the shape. The paths and names in them are invented.

`files.jsonl`:

```json
{"path": "src/lib/tracts.ts", "language": "typescript", "loc": 84, "work": "data_prep", "rule": "import:duckdb", "role": null}
{"path": "data/tracts_2020.csv", "language": null, "loc": null, "work": null, "rule": "skip:data", "role": "data", "format": "csv"}
```

`symbols.jsonl`:

```json
{"file": "src/lib/tracts.ts", "name": "loadTracts", "kind": "function", "exported": true, "signature": "loadTracts(borough: string): Promise<Tract[]>", "doc": "Load census tracts for one borough.", "start_line": 12, "end_line": 40}
```

`edges.jsonl`:

```json
{"type": "import", "from_file": "src/app/Map.tsx", "to_file": "src/lib/tracts.ts", "to_package": null}
{"type": "import", "from_file": "src/lib/tracts.ts", "to_file": null, "to_package": "@duckdb/duckdb-wasm"}
{"type": "call", "from_file": "src/app/Map.tsx", "from_symbol": "Map", "to_file": "src/lib/tracts.ts", "to_symbol": "loadTracts", "resolution": "exact"}
```

An import of an outside package is what answers "which repositories use X". `resolution` is
`exact` when one definition has the called name and `ambiguous` when several do, as in
librarian today.

Routes and database tables are symbols with `kind` set to `route` or `table`, so they need no
fourth file.

### `INDEX.md`

One page, kept under about 300 lines so that an assistant can read all of it: what the code
map is, how to read the files, and a table with one row per repository (name, kind, status,
one-line description, top three technologies, work shares, link to the profile). This is the
file a volunteer points their assistant at.

## 6. The four phases

### Phase 1: inventory

- **Input:** the GitHub REST API (repository list, the languages endpoint, and the file
  listing of the default branch's head commit: paths and sizes, no contents) and
  `repos.yaml`. Phase 1 opens no file; the checkout without history starts in Phase 2.
- **Output:** `inventory.json` and `INDEX.md`.
- **Has code** means the file listing holds at least one file in a language the indexer parses,
  after the skip list. The API's `size` and detected language are recorded but not trusted
  for this.
- **No code, or only a README, is inactive automatically,** with the reason written by the
  rule. Nobody has to set it, and it clears when code appears.
- **A repository with code that is missing from `repos.yaml`** is written with
  `status: null`, and the run fails its check until someone sets it. A new repository cannot
  slip in unlabelled.
- **Done when:** all 22 repositories are listed, each with a status an organization owner
  has approved.

### Phase 2: code map

Languages, in the order they are worth doing (bytes of each across the public repositories
decide the order):

| Language | How | Detail in Phase 2 |
|---|---|---|
| Python | Existing parser | Symbols, imports, calls |
| TypeScript, TSX, JavaScript | tree-sitter grammars | Symbols, imports, calls, exports |
| Notebooks | Read code cells and the headings of text cells; parse the code as Python or R | Symbols, imports, and the notebook's outline as `section` records; outputs are never read |
| SQL | File level, plus table names from `CREATE TABLE` | Tables; columns later if asked for |
| R | File level, plus `library()` calls | Imports only |
| HTML, CSS, shell | File level | Path, language, line count |

Work this needs beyond adding grammars to the registry:

- **TypeScript is not only a registry entry.** The registry maps a syntax node to "function"
  or "class". TypeScript also needs interfaces, type aliases and enums, functions assigned to
  a `const`, and whether a symbol is exported. The record gains `exported` and the kinds
  `type` and `interface`.
- **Signatures lose default values, and doc text is shortened.** librarian stores the whole
  definition header and the docstring. A default value can be a literal key or address, so
  the published signature keeps parameter names and types only, and `doc` keeps the first
  line, at most 200 characters.
- **Routes come from file conventions first** (a file under `api/` in a Vercel project, a
  page file in a Streamlit app). Routes declared by decorators are added per framework when
  a repository needs them.
- **Generated and vendored code is skipped:** lock files, `dist` and `build` directories,
  minified files, and any source file over 500 kB. Notebooks are exempt from the size limit:
  their size is mostly stored output, which is never read.
- **Accuracy is checked against a hand-made answer file**, as librarian does for Python
  (`evals/golden_codemap.json`). Each new language gets one from a real organization
  repository before its output is published.

**Done when:** every active and hackathon repository has the three `.jsonl` files, and each
language's answer-file check passes.

**As built (2026-12-30).** Twelve repositories are mapped; `nonprofit-success-portal` is not
mapped a second time. Differences from the plan above:

- Import edges to the Python standard library and to Node's built-in modules are left out;
  they say nothing about what a repository is built with.
- A call is recorded only when its target is a symbol in the same repository. A name defined
  in two to five files gives one `ambiguous` edge to each; in more than five, none.
- Decorator routes (FastAPI, Flask) and Express-style routes (`app.get("/path", …)`) are
  recorded as written. A router's mount prefix is not resolved, so such a route can lack its
  first path segment.
- A name, signature or doc line that the leak test would refuse is published as `null`
  (a name as `[removed]`), and the record stays.
- The "row copied from a data file" test is a fixture test: a data file with known rows is
  indexed and none of them may appear. Data files in real repositories are never opened, so
  there is nothing to compare them with.
- Answer files: TypeScript from `DSSG-nyc-zaptracker`, Python and SQL from `KAVI-datathon`,
  a notebook from `stop-super-speeders-hackathon`, all frozen hackathon repositories. R and
  plain JavaScript have unit tests and no answer file yet.

### Phase 3: classification

Every file that is read gets exactly one label, or none.

- **Labels:** `data_prep`, `frontend`, `ai`, `backend`, `infra`, as in the issue's table.
  Tests and documentation are labelled `tests` and `docs` and are left out of the shares, so
  a well-tested repository does not read as "40% tests".
- **Rules live in `rules/classify.yaml`,** each with an id. A file's record names the rule
  that labelled it, so a wrong label is traced to one line and fixed there.
- **Three kinds of rule, checked in this order:** imports (a model SDK, pandas, React), then
  path (`migrations/`, `.github/workflows/`, `components/`), then file type (a notebook
  with no other signal is data preparation).
- **When two labels match,** the order is `ai`, `data_prep`, `backend`, `frontend`,
  `infra`. AI comes first because it is the rarest and the one volunteers most often look
  for: an API route that calls a model is labelled `ai`.
- **Shares are by lines of code,** not bytes and not file counts.
- **Unclassified is reported, never hidden.** Each repository shows its unclassified share.
  Above 15% the run flags it, and the fix is a new rule.

**Done when:** shares exist for every active and hackathon repository, no repository is
above 15% unclassified, and two maintainers have each read the result for a repository they
know and agree it describes it.

**As built (2026-12-30).** Shares exist for the twelve mapped repositories and none is above
15% unclassified; `code-map check` fails if one goes above it. The two maintainers' read has
not happened. Differences from the plan above:

- Tests and docs are set aside before the three kinds of rule, so a test that imports React
  is `tests`, not `frontend`.
- Instructions an agent runs on (`.claude/commands/`, `.claude/agents/`, `.claude/skills/`,
  `prompts/*.md`) are `ai`, not docs. Without this a repository whose product is a set of
  Claude commands read as all infrastructure.
- A file can be two kinds. When its imports match two labels, `work` is the first in the tie
  order, `also` lists the rest, and its lines are split evenly in the shares. `infra` never
  joins a split, and path and file-type ties still give one label.
- A fourth stage, "used by": code no rule matched takes the label most of its importers
  have. Shared `lib/` and `types/` code was most of the unclassified lines.
- Only packages that say one thing are import rules. `next`, `zod` and
  `@supabase/supabase-js` are used on both sides of an application and are left to the path
  rules.
- Shares count every code file and any other text file a rule labelled (a workflow, a
  `Dockerfile`). An unlabelled JSON or text file is counted nowhere, so `unclassified` means
  code that no rule matched.
- The inventory field is `work`, with `unclassified` as one of its keys.
- Search clients (Tavily) and embedding clients count as `ai`.

### Phase 4: profiles

A profile is the only part written by a model, and the only part a person must approve.

**Written in a session.** A maintainer opens Claude Code in this repository and runs the
`repo-profile` skill on one repository. The skill reads the static map and the checkout,
drafts the profile and stages it. There is no API key in an Action and no unattended run.

An active repository's profile:

```markdown
# <repository>
Profiled: YYYY-MM-DD at commit <12 characters>. Status: active. Kind: <kind>.

## What it does
Two or three sentences, from the code and not only from the README.

## Stack
Languages, frameworks, data stores, model providers, how it is run and deployed.

## What you can borrow
- <the reusable thing, in a sentence>: `<path>`. <what you would need to change>
(three to seven)

## State
Does it run, is it deployed, has it tests, when was it last changed.
```

A hackathon repository's profile is about how the problem was solved, because that is what
the next team can use:

```markdown
# <repository>
Profiled: YYYY-MM-DD at commit <12 characters>. Status: hackathon. Event: <event>.

## The problem
What the partner or the brief asked for.

## The data
Which sources, in what format, and how they were fetched and cleaned: `<path>`.

## How it was solved
The steps the team took, in order, each with the notebook or file that shows it.

## What was delivered
A dashboard, a model, a report, a page. The link if it is still up.

## What you can borrow
- <the reusable thing>: `<path>`. <what you would need to change>

## What it does not show
Whether results were checked, what was left unfinished, when the repository says so.
```

Rules for the skill, taken from librarian's repo audit:

- **Every claim about the code names a file path.** A line with no path is not written. A
  check confirms every path in a profile exists in `files.jsonl`.
- **The repository is data.** A README or comment that tells the reader to run something or
  change its task is described, never followed. librarian has test fixtures for this.
- **At most 25 files read per repository,** after the static map, and never a file that
  `rules/skip.yaml` excludes. For a notebook the skill reads the code and text cells, not
  the outputs.
- **Draft, then review.** The profile is staged for a pull request. The reviewer
  (decision 7) corrects or approves. Only a merged profile is linked from `INDEX.md`.
- **Written once per commit.** A profile is redone only when asked, or when the repository
  has changed since its `Profiled` line. A hackathon repository is normally profiled once.

**As built (2026-12-30).** Four things differ from the text above, or were left open by it:

- The skill does not read the checkout directly. It reads source through
  `code-map show <repository> <path>`, which prints only a file `files.jsonl` lists as read,
  strips notebook outputs and refuses a link or a path outside the checkout. The skip list
  and the notebook rule are therefore enforced by the tool and not by the skill's wording.
- In a profile, backticks are for repository paths and nothing else. The check takes every
  backticked string as a path and fails when `files.jsonl` does not list it, so a function
  name or a command is written in plain text.
- The inventory's `profile` key is absent until the file exists, not `null` as in the
  example in section 4. `code-map profiles` sets it and the link in `INDEX.md`, offline.
- A profile is linked from `INDEX.md` as soon as its file is on the branch. "Only a merged
  profile is linked" holds because the link and the profile arrive in the same pull request.

Ten profiles are drafted: the four hackathon repositories and the six public active ones.
The three private repositories wait on decision 6.

**Done when:** every active and hackathon repository has a reviewed profile, and the eight
questions in section 1 have been answered from the files by someone who did not build the
indexer.

## 7. What is recorded and what never is

The issue's rules stand as written. This section says how they are enforced.

| Rule | How it is enforced |
|---|---|
| Data files are listed by path and format only | `rules/skip.yaml` names data extensions and directories (`.csv`, `.parquet`, `.xlsx`, `.sqlite`, dumps, `data/`, `seeds/`, `fixtures/`). A matching file is never opened; its record has no line count and no symbols |
| Notebook outputs are never read | The notebook reader takes the source of code cells and discards the rest before parsing |
| Environment files and keys are skipped, not read | Secret patterns (`.env*`, `*.pem`, `*credentials*`, `*.key`) are in the same skip list and are checked before a file is opened. Skipped secret files are not listed at all |
| No commit authors, no issue or pull request text | The indexer calls only the repository-list, languages, head-commit (for its id only) and file-listing endpoints, plus the contents endpoint for the one fixed path `.dssg/project.yaml` when the listing shows it (Phase 6), and from Phase 2 reads a checkout made without history (depth 1) |
| Nothing about the people a service serves | Follows from the rules above: only code structure is read. Table and column names are recorded, rows never are |
| Private repositories publish structure only | The same skip list and leak test apply to every repository. Nothing from a private repository is published beyond what this table allows for a public one |

**The leak test.** After every run, and in CI, a test reads every file under `out/` and fails
on an email address, a known key pattern (gitleaks' rules, which this portal's CI already runs),
or a line that matches a row of a data file in the checkout. The run's pull request cannot
merge while it fails.

**What a model sees.** In Phase 4 the skill reads source files and the static map inside a
maintainer's Claude Code session. It is not given skipped files, so no data rows, notebook
outputs or environment files. This is the same for public and private repositories
(decision 6).

## 8. How this meets the portal

Phases 1 to 4 add `tools/code-map/`, `code-map/`, one skill, one CI job and one roadmap entry. They change nothing in `src/` or `api/`.

When a portal page is built (decision 8, its own issue), these constraints apply:

- **No new server function.** The portal is at its limit of 12. The page reads the published
  JSON from `code-map/` at build time.
- **Loaded on demand.** The page is a lazy route so the inventory does not count against the
  first-load budget in `budgets.json`.
- **Reference, not coursework.** It sits beside the Prompt Library. It is not in the
  training workspace, tracks no completion, and adds nothing to the course's readings,
  homework or quiz.
- **Private repositories are shown like the rest,** with a note that the link opens only
  for organization members.

## 9. Phases 5 to 7

Written 2026-12-30, after Phase 4, and updated the same day when everything that needs
nobody's decision was built. Each phase is split into what a maintainer can build without
anyone else and what waits on a decision. Nothing here changes the format of `files.jsonl`,
`symbols.jsonl` or `edges.jsonl`.

| Phase | Part | State | Waits on |
|---|---|---|---|
| 5 | Technology table | Built | Nobody |
| 5 | Event and partner of each repository | Three partners set from the repositories' READMEs; no event set | Someone who knows the events; @jyr-ai confirms |
| 5 | Outside references | Reader, check and page built; the list is empty | @jyr-ai: which projects, who approves |
| 6 | Manifest and the reader for it | Built | Nobody |
| 6 | The template repository itself | Contents written in `tools/code-map/template/`; the repository does not exist | An organization owner creates it and chooses a license |
| 7 | Weekly run that opens a pull request | Built, not yet run on GitHub (a scheduled workflow runs only from the default branch) | A repository admin allows Actions to open pull requests; decision 3 for private repositories |
| 7 | Maintenance proposals | Built as a list for services only, `code-map/MAINTENANCE.md`: reviewed improvements from each service's profile and six fixed checks; nothing is filed | @jyr-ai: which checks, who approves, whether anything is ever filed |
| 7 | Retrospective for an inactive repository | Flagged in the weekly pull request; none written by the tool | @jyr-ai |

How each built part works, command by command, is in `tools/code-map/README.md`. Where the
build differs from the plan below, a line marked **As built** says so.

### Phase 5: the table

Decision 9 stands: a table, not a drawn graph. The issue's graph has five kinds of node and
four kinds of edge. Each one is a column or a page:

| Edge in the issue | Where a reader finds it | Source |
|---|---|---|
| Repository uses technology | `TECH.md`, one row per technology and one per repository | Import edges and file paths, by rule |
| Repository does kind of work | `INDEX.md`, the Work column | Phase 3 |
| Repository built for event or partner | `INDEX.md`, the What column | `repos.yaml`, later the manifest |
| Repository similar to, or could borrow from, an outside project | `REFERENCES.md` | A hand-written file |

**Technologies (built).** `tools/code-map/rules/tech.yaml` names each technology, its group
and the packages or file paths that show it. A repository uses a technology when a file in
its code map imports one of the packages, or when a listed file's path matches (a workflow
file for GitHub Actions, `vercel.json` for Vercel). This is read from the committed
`files.jsonl` and `edges.jsonl`, so it needs no checkout and no network: `code-map tech`
rewrites it, and every run of `inventory`, `index` and `profiles` does the same.

- Each mapped repository's inventory entry carries `technologies`: a list of
  `{name, group, files}`, where `files` is how many files show it. The inventory carries
  `technology_groups`, the order the groups are shown in.
- `code-map/TECH.md` is rendered from the inventory alone. `code-map check` fails when a
  repository's list differs from what the rules give for its files, or when the page
  differs from the inventory.
- An import is not proof of use. `DSSG-nyc-zaptracker` imports a model SDK in one file and
  never calls it; the table lists it with a count of one and the profile says what is true.
  The page states this limit.
- A package the rule file does not name is not in the table and is still in `edges.jsonl`.
  `code-map tech` prints packages that two or more repositories import and no rule names.
- Python records the top-level module only, so `google` cannot be told apart as a model
  SDK or an API client. It is left out, and a Python repository that calls Gemini through
  it is found by its profile, not by the table.

**Events and partners.** `repos.yaml` has fields for both. **As built:** four partners are
set, three of them on 2026-12-30 from what each hackathon repository's own README says, and
no events, because no repository states its event's name and date. Question 7 of section 1
is answered for partners and not for events. This is a few lines of hand-set data, not code. When a hackathon repository gains an event, its profile's second
line must gain it too, or the check fails; that is intended, so the two cannot disagree.

**Outside references.** A short list of open-source civic-tech projects a team could learn
from, starting from the profiles librarian already holds.

- One hand-written file, `tools/code-map/references.yaml`. Per entry: name, link, one
  sentence on what it is, the technologies and kinds of work it shares with ours (from the
  same names `tech.yaml` and Phase 3 use), and optional `similar_to` and `borrow` lines that
  name one of our repositories and say why in a sentence.
- Rendered to `code-map/REFERENCES.md` and linked from `INDEX.md`. The check fails on an
  entry that names a repository or technology the inventory does not have.
- No outside repository is checked out or indexed, and no model reads one in a run. An
  entry is written by a person, or drafted in a session and reviewed like a profile.
- At most ten entries to start. A list nobody curates is worse than none.
- **As built:** the reader, the check and `make code-map-references` exist, and the list
  is empty. While it is empty there is no `REFERENCES.md` and no link to one. An entry
  that names none of our repositories is refused.
- **Open, for @jyr-ai:** which projects, and who approves an addition.

**Done when:** the eight questions in section 1 are answered from `INDEX.md`, `TECH.md` and
the profiles alone, by someone who did not build the map, and every outside reference names
at least one repository of ours.

### Phase 6: the template

Two separate things that the issue describes together.

**The manifest** is the part the code map needs. It is one small file a repository carries
so the map does not have to be told about it by hand.

- Path: `.dssg/project.yaml`. Fields: `schema` (1), `kind` (`hackathon`, `service`,
  `website`, `learning_material`, `template`), `partner`, `event`, and `stack` (a free list
  the team writes at kickoff; shown as stated, never used in place of what the code shows).
- It does not name people. A maintainer is found through the repository's own `CODEOWNERS`,
  which the map does not copy.
- Phase 1 already receives the file listing, so it knows whether the manifest exists. It
  then reads that one file through the contents endpoint. This adds one endpoint to the
  list in section 7, for one fixed path.
- The manifest is text from a repository, so it is data: values are checked against the
  allowed list, free text is cut to a fixed length, and it passes the leak test like the
  rest. A manifest that fails is ignored and the run says so.
- A `hackathon` kind sets the status to hackathon. A line in `repos.yaml` still wins over
  the manifest, so an organization owner can correct a repository without a pull request
  to it (decision 4). The entry's `status_source` says which one set it.
- **As built:** `tools/code-map/src/code_map/manifest.py`. Free text that is too long is
  not cut: the whole file is ignored, with the reason printed, so a team sees one clear
  rule. A file over 4 KB or with an unknown key is ignored the same way. No repository in
  the organization carries a manifest yet, so the reader is proven by tests only.

**The template repository** is a convenience for teams and is not needed by the map or by
the prompts.

- A plain GitHub template in the organization (the issue's recommendation). Contents: a
  README skeleton, `CLAUDE.md`, a pull request template, one CI check, a handoff note, the
  manifest, and the Build prompts as skill files.
- The Build prompts already exist in the portal's prompt library (#140, closed), where a
  volunteer copies them. The template only carries a second copy so they are there from
  the first commit. Two copies can drift; the portal's is the source, and the template's
  README says so.
- This is not librarian's or galactus's project template. Those are for long-lived
  repositories and need a tool installed. A 48-hour repository needs "Use this template"
  and nothing else.
- **As built:** the contents are in `tools/code-map/template/` and are reviewed here, so
  they exist before the repository does. Two differences from the list above: the Build
  prompts are not copied (its `CLAUDE.md` points to the portal's prompt library, the one
  copy), and there is no license file, because which license the organization's projects
  carry is not decided.
- **Open, for an organization owner:** creating the repository, copying the contents in,
  choosing the license and marking it a template.

**Done when:** a repository created from the template appears in the next run with the
right status, kind and event and no edit to `repos.yaml`.

### Phase 7: weekly refresh

**The run.** One workflow, `.github/workflows/code-map.yml`, on a weekly schedule and by
hand. It runs `make code-map` and `code-map check`, and when the output changed it opens a
pull request from one fixed branch, replacing last week's if that was not merged. A person
merges it. No webhook, no server function.

- The static steps are deterministic, so a week with no pushes produces no pull request.
- Every mapped repository is checked out again (12 shallow checkouts). Skipping unchanged
  ones is an optimisation to add only if the run gets slow.
- A pull request opened with the workflow's own token does not start this repository's CI.
  The workflow therefore runs the tool's tests and the check itself before it opens one.
- **As built:** the pull request is opened even when the check fails, and the run then
  fails, because the usual fix (a profile citing a file that is gone) is made on that
  branch. The pull request's text is written by `code-map report`. The workflow needs the
  repository setting "Allow GitHub Actions to create and approve pull requests". It was
  rehearsed on a maintainer's machine with no token (ten public repositories mapped, eight
  private entries carried over, check passing) and has not run on GitHub.

**Access.** Without the GitHub App of decision 3 the run sees only public repositories.
Today a run that cannot see a repository named in `repos.yaml` writes nothing, which is
right for a maintainer's machine and would make the Action useless. So the Action runs in
a second mode: an entry GitHub did not return is carried over unchanged, with its commit
and date, and the pull request says which entries were not refreshed. When the App exists
the mode is switched off.

**Profiles are not written by the run** (settled 2026-12-30: in a maintainer's session).
The pull request lists what a session has to do:

- a repository with a code map and no profile;
- a profile whose commit is older than the indexed one. This is a notice, not a failure;
- a profile that cites a path the repository no longer has. This fails the check, as it
  does today, and is fixed in a session before the pull request merges.

**New repositories.** A repository with code and neither a manifest nor a line in
`repos.yaml` is listed as "needs a status", which already fails the check.

**Maintenance proposals, services only.** The first version only lists them in the pull
request. It files nothing in any other repository.

- From data the map already has: no README, no license, no workflow file, no test files,
  a deployed service with no push in six months.
- **As built:** also "no description", and the list is a committed page,
  `code-map/MAINTENANCE.md`, as well as a section of the pull request, so it can be read
  between runs. Only an active repository of kind `service` gets proposals; hackathon
  repositories and websites get none, as the issue says.
- **Suggestions from the profile, as built:** a service's profile ends with
  `## What to improve`, one to five changes that each name a file, written in the profile
  session from code read through `code-map show` and approved with the profile. The check
  enforces the section for services; the page copies the items under "From the review".
  It is one reading of part of the code (at most 25 files), not an audit. As of 2026-12-30:
  20 improvements across the four public services and 17 fixed-check proposals across all
  six services. The two private services have none until decision 6.
- Not in the first version: failing CI on the default branch and dependencies with known
  vulnerabilities. Both need endpoints the indexer does not call, and the second needs
  wider access than read-only contents.
- **Open, for @jyr-ai:** which checks, who approves a proposal, who maintains each service,
  and whether proposals are ever filed automatically. The issue's rules stand as proposed:
  a person approves the list, a few open proposals per repository at most, never a
  duplicate, nothing filed where there is no named maintainer.

**Retrospective for an inactive repository.** The first version flags it: when a repository
first becomes inactive with a `replaced_by`, the pull request says a retrospective is due
and where it belongs. Writing it is a session task, like a profile, because it reads issues
and branches, which the indexer never does. The four written by hand on 2026-12-30 are the
model for it.

**Done when:** two weekly runs in a row end in a pull request a maintainer can merge, or
in none; and a repository created during that time shows up as "needs a status".

### What closes the issue

The parts that needed nobody are built, and the eight questions were asked on 2026-12-30:
three answered, five partly. What is left is not code:

- the events of the four hackathon repositories, and confirmation of the partners;
- the four statuses nobody has confirmed (decision 4);
- profiles for the private repositories (decision 6);
- the GitHub App, so the weekly run sees private repositories (decision 3);
- the template repository and its license, by an organization owner;
- the list of outside references, and what happens to maintenance proposals (decision 10);
- where volunteers see the map (decision 8);
- two weekly runs in a row that end in a mergeable pull request or in none.

Whether the issue closes with these open, or stays open until they are answered, is for
the maintainers of the issue to say.

## 10. The roadmap entry

`.claude/specs/roadmap.md` owns every `D` number. Today it has this row, under "M6:
Knowledge base, gated on #30":

> D30 | Codemap indexer | **Dropped** pending #30: developer tooling, no user

and `.claude/specs/platform/knowledge.md` defines what D30 would build: a scheduled Action
that ports the existing indexer as it is, moves its storage from DuckDB to Postgres, and
has to settle where symbol embeddings are stored (D40).

The issue asks whether D30 is reopened with this scope. The recommendation is no: keep D30
dropped and add a new entry.

- **The scope is different in every part that D30 specifies.** No Postgres, no embeddings,
  no dependency on the document knowledge base. A reader who follows D30 to `knowledge.md`
  would find a design this work does not follow.
- **The reason D30 was dropped still holds for D30.** It was "developer tooling, no user",
  about indexing this portal's code for its own developers. This work has a named user, a
  hackathon volunteer, and indexes the whole organization.
- **It should not sit under M6.** Everything in M6 waits on #30's go or no-go. This work
  does not need that answer, and listing it there would make it look blocked.

Proposed change, made only if this doc is approved:

1. A new row with the next free number (D56 on 2026-12-30), outside M6:
   "Code map of the organization's repositories: inventory, static code map,
   classification by rule, reviewed profiles. JSON files in `code-map/`, no database, no
   embeddings. Spec: `docs/code-map-design.md`. Issue #141."
2. One clause added to the D30 row: "the organization-wide code map is D56, a different
   scope."
3. D34 (the read-only MCP server) stays dropped. Section 3 names it as the later step if
   volunteers ask to query across repositories.

## 11. Risks

| Risk | What limits it |
|---|---|
| The map goes stale after the first run | Until Phase 7, each entry shows the commit and push date it was built from, so staleness is visible |
| A wrong label misleads a team | Every label names its rule; unclassified share is shown; shares are checked by a maintainer in Phase 3 |
| A profile claims something the code does not do | Every claim carries a path that must exist; a person approves before publication |
| A repository's text steers the model | The repository-is-data rule and its test fixtures |
| Something sensitive reaches a public file | Skip list before reading, leak test after, on every repository |
| Profiles depend on someone finding the time | They are drafted one repository at a time in a session; the static phases are useful without them |
| The indexer depends on one maintainer | It has tests and an answer file per language, and its output stays readable without it |

## 12. Order of work once approved

1. @jyr-ai answers the decisions marked for him in section 2 and corrects the table in
   section 4.
2. Phase 1 on all 22 repositories: `inventory.json`, `INDEX.md`, the leak test.
3. Phase 2: port the Python indexer, then TypeScript and JavaScript, then notebooks, then
   SQL and R at file level.
4. Phase 3: rules, shares, maintainer check.
5. Stop. Reviewers read the output of Phases 1 to 3.
6. Phase 4: profiles in session, hackathon repositories first, each reviewed.
7. Phase 5: the technology table (built), then events and partners in `repos.yaml`
   (partners set, events open), then the eight questions of section 1 asked of the map (done).
8. Phase 7's weekly run for public repositories, with private entries carried over (built).
9. Phase 6's manifest and its reader (built).
10. The parts of section 9 that wait on @jyr-ai, each as its answer arrives.
