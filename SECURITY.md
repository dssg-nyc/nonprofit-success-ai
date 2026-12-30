# Security

## Report a problem

Report security problems privately. Please do not open a public issue or pull request, and
do not access or change other people's data while checking it.

Use GitHub's **Report a vulnerability** button on this repository's Security tab
(Security > Advisories > Report a vulnerability). That opens a private security advisory
visible only to you and the maintainers. If you cannot use GitHub, email
**dssgnyc@gmail.com**.

Please include:

- what the problem is and which part of the portal it affects (route, table, screen)
- steps to reproduce, or a proof of concept
- the impact you expect (for example, access to another partner's data)
- any suggested fix

Never include real partner data, credentials or tokens in a report.

**(draft proposal)** We aim to reply within a week, and will keep you updated while the
report is investigated.

## Rules for contributors

- **No secrets in the repo.** `.env` stays local. Run `make hooks` to get the gitleaks check.
- **`VITE_` means public.** Anything with that prefix ships to every browser. Model keys and
  the Supabase service-role key never get it.
- **Access control lives in the database.** Row-level security is enabled on every
  table and forced on most. A check in a React component is not a guard.
- **Keep personal data out of the app tables.** Applicants and volunteers are filed in
  Salesforce and the tables keep their ids. Do not add name or email columns for them. Treat free-text
  fields, such as feedback and intake answers, as possibly personal.
- **Server routes require a signed-in caller**, apart from the health and keep-alive routes.
- **Logs carry no prompts, rows or raw errors.** Use `src/observability/log.ts`.
- **Migrations are append-only** once applied anywhere beyond your laptop. Say in the PR what
  access rules changed.
- **Test with test accounts**, not real nonprofits' or volunteers' records.

More detail: [.claude/specs/db/security.md](.claude/specs/db/security.md).
