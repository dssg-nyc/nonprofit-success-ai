# About this directory

These are the contents of the organization's project template (docs/code-map-design.md,
section 9, Phase 6). They are kept here, reviewed, until an organization owner creates the
template repository. This file is not copied into it.

To publish: create an empty repository in the organization, copy everything in this
directory except this file into it (the dot-directories too), and in its settings tick
"Template repository". A team then clicks "Use this template".

What is here:

- `README.md`, `HANDOFF.md`, `CLAUDE.md`: skeletons a team fills in.
- `.dssg/project.yaml`: the manifest the code map reads. A repository made from the
  template is listed as a hackathon repository on the next weekly run, with no edit to
  `tools/code-map/repos.yaml`. A test in this tool reads this file, so it cannot drift from
  the reader.
- `.github/workflows/check.yml`: one check (no secret file committed, manifest filled in).
- `.github/PULL_REQUEST_TEMPLATE.md`, `.gitignore`.

What is not here, on purpose:

- **A license.** Most mapped repositories have none (`code-map/MAINTENANCE.md`). Which license the
  organization's projects carry is an organization owner's decision; add the `LICENSE` file
  to the template when it is made.
- **The Build prompts.** The portal's prompt library is the one copy; `CLAUDE.md` points to
  it. A second copy here would go out of date.
- **Any tool to install.** A 48-hour repository needs "Use this template" and nothing else.
