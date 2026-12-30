# code-map

A map of what the dssg-nyc organization has built: every repository, what it is,
whether anyone still runs it, and for those with code, its files, functions, routes, tables,
imports and calls. The output is committed in [`code-map/`](../../code-map/);
start at [`code-map/INDEX.md`](../../code-map/INDEX.md). Issue #141.

Phase 1 (the inventory), Phase 2 (files, symbols and edges per repository) and Phase 3 (the
kind of work each file is) are built. Phase 4 (a written profile per repository) is built
and in progress: the public active and hackathon repositories have a draft, the private ones
wait on a decision (see [Profiles](#profiles)). Of Phases 5 to 7, the technology table, the
manifest reader, the maintenance proposals, the weekly run and the reader for outside
references are built; what waits on a decision is listed in section 9 of
[`docs/code-map-design.md`](../../docs/code-map-design.md).

## Run it

```sh
make code-map         # rebuild code-map/ from GitHub: the inventory, then each repository's map
make code-map-check   # the tool's tests, then an offline check of code-map/ (what CI runs)
make code-map-profiles  # link every profile.md from the inventory and INDEX.md, offline
make code-map-tech    # rewrite TECH.md (which repository uses which technology), offline
make code-map-maintain  # rewrite MAINTENANCE.md (what each service should improve), offline
make code-map-references  # check references.yaml and rewrite REFERENCES.md, offline
```

`make code-map` needs `uv` and GitHub access that can see the organization's private
repositories: `gh auth login`, or `GITHUB_TOKEN` in the shell. Without it GitHub returns
only the public repositories, the run sees that repositories named in `repos.yaml` are
missing, and it writes nothing.

The output has no timestamps and is sorted, so running it twice changes nothing unless the
organization changed. `indexed_commit` and `pushed_at` move whenever a repository is pushed
to; expect those lines in the diff.

To rebuild one repository's map: `cd tools/code-map && uv run code-map index --only <name>`.

## What it reads

The inventory makes four GitHub API calls per repository: the repository list, the language
byte counts, the default branch's head commit, and that commit's file listing (paths and
sizes). It opens one file, and only when the listing shows it: the manifest
`.dssg/project.yaml` (see [The manifest](#the-manifest)).

The index step then fetches each active and hackathon repository at the recorded commit,
with no history, into `~/.cache/code-map/checkouts/`, and parses the code there. A repository
marked `pushed_from` is a copy of another and is not mapped. Nothing reads commit authors,
issues, pull requests or comments. The token is passed to git through the environment, never
in a URL.

File paths are sorted into classes by [`rules/skip.yaml`](rules/skip.yaml) and only the
counts reach the output:

| Class | Examples | Phase 1 | Later phases |
|---|---|---|---|
| secret | `.env*`, `*.pem`, `*credentials*` | not counted | never opened, never listed |
| generated | `node_modules/`, lockfiles, `*.min.js` | not counted | never opened |
| data | `data/`, `seeds/`, `*.csv`, `*.xlsx`, `*.docx` | counted | listed by path and format, never opened |
| code | `.py`, `.ts`, `.ipynb`, `.sql`, `.R`, `.html` | counted | parsed |

Notebooks are parsed whatever their size, since most of it is stored output. Only each
cell's type and source are read; outputs never are.

`code-map check` fails if anything under `code-map/` contains an email address or a key
pattern. A repository being private does not keep it out: its name, description, languages
and status are published here with the rest.

## The three files per repository

`code-map/repos/<name>/`, one JSON record per line, sorted, no timestamps.

- `files.jsonl`: `path`, `language`, `loc` (non-blank lines), `role` (`data` for a data
  file, which also has `format`). A notebook has `kernel`. `work`, `also` and `rule` are the kind
  of work, any second kind, and the rule that set them (see below); `work` and `rule` are
  `null` when no rule matched.
- `symbols.jsonl`: `file`, `name`, `kind`, `exported`, `signature`, `doc`, `start_line`,
  `end_line`. Kinds are `function`, `class`, `method` (named `Class.method`), `interface`,
  `type`, `enum`, `const` (exported only), `section` (a notebook heading, with `cell` and
  `level`), `route` and `table`. A signature has parameter names and types and no default
  values; `doc` is the first line, at most 200 characters. In a notebook, line numbers count
  through its code cells joined together, and `cell` says where to look.
- `edges.jsonl`: `import` edges (`from_file`, and `to_file` inside the repository or
  `to_package` outside it; the Python standard library and Node built-ins are left out) and
  `call` edges (`from_file`, `from_symbol`, `to_file`, `to_symbol`, `resolution`).
  `from_symbol` is `null` for a call at the top of a file. `resolution` is `ambiguous` when
  the name is defined in two to five files and nothing says which is meant.

What it gets wrong, on purpose: a call through an object whose type is not known
(`client.send()`) is not recorded; a router's mount prefix is not added to its routes; R gets
imports only; SQL gets table names only.

## Kinds of work

Every file that was read gets a label from [`rules/classify.yaml`](rules/classify.yaml):
`ai`, `data_prep`, `backend`, `frontend` or `infra`, or `tests` / `docs`, which are left out
of the shares. The stages, in order, and the first that matches decides:

1. **First rules**: tests, then instructions an agent runs on (`.claude/commands/`,
   `prompts/*.md`), which are `ai`, then docs.
2. **Imports**: an outside package the file imports (`import:pandas`).
3. **Path** (`path:server`).
4. **Language** (`type:sql`).
5. **Used by**: code that nothing above matched takes the label most of the files importing
   it have (`used-by:frontend`). This is how shared `lib/` and `types/` code gets a label.

A file whose imports match two kinds is both: a Streamlit dashboard that imports pandas is
`data_prep` and `frontend`. `work` holds the first in the order ai, data_prep, backend,
frontend, infra; `also` holds the rest; the shares split the file's lines evenly between
them. `infra` never joins a split, and a path or language that matches two kinds gives only
the first.

`files.jsonl` names the rule behind every label, so a wrong label is traced to one line of
the rules file and fixed there, never in the output. The inventory's `work` holds each
repository's shares by lines, with `unclassified` for code no rule matched. Above 15%
unclassified, `code-map check` fails and the fix is a new rule.

To see what a rule labelled, search `files.jsonl` across `code-map/repos/` for its id.

## Profiles

`code-map/repos/<name>/profile.md` is the one file under `code-map/` written by a model and
not by the tool. A maintainer drafts it in a Claude Code session with the `repo-profile`
skill ([`.claude/skills/repo-profile/SKILL.md`](../../.claude/skills/repo-profile/SKILL.md)),
one repository at a time, and a person approves it in a pull request. Nothing runs
unattended and no API key is involved.

The skill reads source only through one command, which is where the reading rules are kept:

```sh
cd tools/code-map && uv run --locked code-map show <name> <path>
```

It prints a file from the checkout only if `files.jsonl` lists it as read (so never a data
file, a secret file or a generated one), prints a notebook's cells without their outputs,
and refuses a link or a path outside the checkout. The skill shows at most 25 files per
repository.

After adding or removing a profile, run `make code-map-profiles`. It sets the `profile` key
on that repository's inventory entry and the link in `INDEX.md`. The key is present only
when the file exists.

`code-map check` fails a profile when:

- its first two lines are not the title and the `Profiled:` line for the commit, status and
  kind (or event) the inventory records;
- a section is missing, out of order or empty. Active: What it does, Stack, What you can
  borrow, State. Hackathon: The problem, The data, How it was solved, What was delivered,
  What you can borrow, What it does not show;
- a section other than "What it does not show" cites no path, or "What you can borrow" has
  fewer than one or more than seven items, or an item cites no path;
- anything in backticks is not a path `files.jsonl` lists (a directory ends with `/`). In a
  profile, backticks are for paths only: a function name or a command goes in plain text;
- the inventory's `profile` key and the file disagree.

The check proves a cited file exists. It cannot prove the sentence about it is true; that is
what the reviewer is for.

## Technologies

`code-map/TECH.md` answers "which repositories use Supabase?" in one row. It is the table
form of the issue's graph (Phase 5; a table, not a drawing, by decision 9 of the design doc).

[`rules/tech.yaml`](rules/tech.yaml) names each technology, its group, and the packages or
file paths that show it. A repository uses a technology when a file in its code map imports
one of the packages, or a listed file's path matches. This is read from the committed
`files.jsonl` and `edges.jsonl`, so `make code-map-tech` needs no checkout and no network;
`make code-map` and `make code-map-profiles` rewrite it too.

Each mapped repository's inventory entry carries `technologies`, a list of
`{name, group, files}` where `files` is how many files show it. `code-map check` fails when
that list differs from what the rules give, or when `TECH.md` differs from the inventory.

Three limits, also stated on the page:

- An import is not proof of use. A file can set a client up and never call it.
- A library loaded from a script address, or a service called over plain HTTP with no package, is not found. `KAVI-datathon`'s map library and the open-data calls in three repositories are missed this way; the profiles name them.
- A package the rule file does not name is not in the table. `code-map tech` prints the
  packages two or more repositories import that no rule names; add one when a volunteer
  would look for it by name.
- Python records the top-level module only, so the `google` module is left out: it does
  not say which Google library was used.

## The manifest

A repository can say what it is, so nobody has to add it to `repos.yaml`. The file is
`.dssg/project.yaml`; [`template/.dssg/project.yaml`](template/.dssg/project.yaml) is a
commented copy.

```yaml
schema: 1
kind: hackathon        # or service, website, learning_material, template
partner: Name of the partner organization
event: Name of the hackathon, Month Year
stack: [React, Supabase]   # what the team planned to use
```

- `kind: hackathon` gives the status `hackathon`; any other kind gives `active` with that
  kind. The entry's `status_source` is `manifest`.
- A line in `repos.yaml` wins, key by key, so a maintainer can correct a repository
  without a pull request to it.
- `stack` is shown in `INDEX.md` as "Stack as the team stated it" and kept as
  `stack_stated`. It never replaces what the code shows in `TECH.md`.
- The file is text from a repository, so it is data. It is ignored whole, and the run says
  why, when it is over 4 KB, is not valid YAML, has a key not listed above, a kind not
  listed above, a partner or event that is not one plain line of at most 80 characters, or
  contains an email address or a key pattern. It names no people.

[`template/`](template/) holds the contents of the organization's project template, kept
here until an organization owner creates that repository;
[`template/TEMPLATE.md`](template/TEMPLATE.md) says how.

## Maintenance proposals

`code-map/MAINTENANCE.md` lists what the maintainer of each **service** could improve: an
active repository whose kind is `service`. A hackathon repository is frozen and gets none,
and neither does a website. **Nothing is filed anywhere**: the page is the list a person
approves from, and whether anything is ever filed in another repository is not decided
(design doc, decision 10).

There are two kinds of proposal.

**From the review.** A service's profile ends with `## What to improve`: one to five
changes, most important first, each naming the file it is about. They are written in the
same maintainer's session as the rest of the profile, from code read through
`code-map show`, and approved with it in a pull request. `code-map check` fails a service
profile without the section, with more than five items, or with an item that names no file
the map lists. The tool never writes these; `make code-map-maintain` only copies them onto
the page. A service with no profile shows as "no profile yet" (today the private ones).

**From the fixed checks.** Six, the same for every service:

| Id | Found when |
|---|---|
| `readme` | no README at the top level |
| `description` | GitHub's description is empty |
| `license` | GitHub names no license and no license file is listed |
| `ci` | no file under `.github/workflows/` |
| `tests` | no file the classification labels `tests` |
| `quiet` | no push in six months |

"Six months" counts back from the newest push anywhere in the organization, not from
today, so the output stays the same until something is pushed. Each entry carries
`maintenance`, the list of ids; `code-map check` fails when it or the page is stale. The
checks are in [`src/code_map/maintain.py`](src/code_map/maintain.py). Failing CI and
vulnerable dependencies are not checked: both need GitHub endpoints this tool does not call.

The page ends with the upkeep of the map itself: statuses nobody confirmed, mapped
repositories with no profile, hackathon repositories with no event or partner.

## Outside references

[`references.yaml`](references.yaml) is a hand-written list of open-source projects outside
the organization that a team could learn from, at most ten. An entry must name at least one
of our repositories with a one-sentence reason, and may use only the technology names of
`rules/tech.yaml` and the kinds of work above. The tool never opens an outside project.

The list is empty: which projects belong on it and who approves one is not decided. While
it is empty there is no `code-map/REFERENCES.md` and `INDEX.md` does not link one. The file
itself shows the shape of an entry.

## The weekly run

[`.github/workflows/code-map.yml`](../../.github/workflows/code-map.yml) runs on Mondays
and by hand. It runs the tool's tests, refreshes `code-map/`, and when something changed
opens one pull request from the branch `code-map/weekly`, replacing last week's if nobody
merged it. A person merges it. It writes no profile and files nothing in another repository.

- **It sees public repositories only.** Its token cannot read the private ones, so their
  entries are carried over exactly as the last maintainer's run left them
  (`code-map inventory --carry-over`), and the pull request names them. `make code-map` on
  a maintainer's machine is what refreshes those. An entry that was public and is gone is
  not carried over.
- **The pull request's text is the to-do list** (`code-map report --base <old inventory>`):
  whether the check passes, repositories that need a status, new and removed repositories,
  changed status or partner, a repository that became inactive and is due a retrospective,
  profiles to write or refresh, and maintenance proposals that are new or no longer apply.
- **A failing check still opens the pull request** and fails the run. The usual cause is a
  profile that cites a file its repository no longer has, and the fix is made on that branch.
- **One setting, once, by a repository admin:** Settings > Actions > General > "Allow
  GitHub Actions to create and approve pull requests". Without it the last step fails.
- A pull request opened by the workflow's token does not start `ci.yml`. The workflow runs
  the tool's tests and the check itself; to run the rest, close and reopen the pull request.

To see what the run would do, on a copy:

```sh
cp -R code-map /tmp/cm && cp code-map/inventory.json /tmp/before.json
cd tools/code-map
uv run code-map inventory --out /tmp/cm --public-only --carry-over --carried-out /tmp/carried.txt
uv run code-map index --out /tmp/cm --carried /tmp/carried.txt
uv run code-map report --out /tmp/cm --base /tmp/before.json --carried /tmp/carried.txt --with-check
```

Without a token GitHub allows 60 requests an hour, which is about one such run.

## Answer files

[`golden/`](golden/) holds one hand-made answer per language for a real file: its symbols,
imports and calls, written by reading the source. `code-map check` compares them with the
committed output. If one fails after a rebuild and the tool did not change, the file changed
upstream: read it again and correct the answer.

## Status and kind

Set by hand in [`repos.yaml`](repos.yaml), changed by pull request, or by the repository's
own [manifest](#the-manifest) when `repos.yaml` has no line for it. `partner` and `event` are
set the same way. A hackathon repository's profile repeats its event on its second line, so
after setting an event, add ` Event: <the same text>.` there or the check fails.

- `active`: someone runs it or is still building it. Needs a `kind`: `service`, `website`,
  `learning_material` or `template`.
- `hackathon`: built in one event and frozen. Kept for how the problem was solved.
- `inactive`: nothing to index. A repository with no commits, only a README, or no code is
  marked inactive by the tool, with the reason; it needs no entry.

A repository that has code and no status fails the run: the tool does not guess.
`confirmed: false` marks a status that is a proposal, and the index says so.

## Adding a repository

Create it in the organization, from the template once that exists, and its manifest places
it on the next run. Without a manifest, run `make code-map` (or wait for the weekly pull
request, which lists it under "Needs a status") and add its status to `repos.yaml`.
