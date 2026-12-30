# Maintenance proposals

What a maintainer could fix in each mapped repository of dssg-nyc, found by fixed checks over the code map. Generated from `inventory.json` in this directory; do not edit by hand. [INDEX.md](INDEX.md) lists every repository and what it is.

**Nothing here is filed anywhere.** A person reads the list, decides which proposals are worth an issue and opens it in the repository, using the title and text below. A hackathon repository is frozen, so it is only asked for a README, a description and a license: the three things someone needs before borrowing from it.

The checks see file names and the repository's settings, not behaviour. A repository with a test file passes "Add a first test" whatever that test covers. Failing CI and dependencies with known vulnerabilities are not checked: the map does not read them. "Quiet" is counted back from 2026-12-30, the newest push in the organization.

## By repository

| Repository | Status | Proposals |
|---|---|---|
| [datadiplomats-website](https://github.com/dssg-nyc/datadiplomats-website) | active, website | none |
| [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker) | hackathon | Choose a license |
| [dssg-nyc.github.io](https://github.com/dssg-nyc/dssg-nyc.github.io) | active, website | Add a description on GitHub |
| [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash) | active, service | Choose a license; Add a CI check; Add a first test; Confirm it still runs, or mark it inactive |
| [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent) | active, service | Choose a license; Add a CI check; Add a first test |
| [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private) | active, service | Add a README; Choose a license; Add a CI check; Add a first test |
| [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private) | active, service | Add a description on GitHub; Choose a license; Add a CI check; Add a first test |
| [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai) | active, service | Choose a license |
| [KAVI-datathon](https://github.com/dssg-nyc/KAVI-datathon) | hackathon | none |
| [lescc-hackathon](https://github.com/dssg-nyc/lescc-hackathon) | hackathon | Add a description on GitHub; Choose a license |
| [nonprofit-success-ai](https://github.com/dssg-nyc/nonprofit-success-ai) | active, service | Choose a license |
| [stop-super-speeders-hackathon](https://github.com/dssg-nyc/stop-super-speeders-hackathon) | hackathon | none |

21 proposals across 9 of 12 mapped repositories.

## By proposal

### Add a README

The repository has no README at its top level. Say what it does, who it was built for, how to run it and whether it is still in use.

- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)

### Add a description on GitHub

The repository has no description, so it shows as a bare name in the organization's list and in the code map. One sentence in the repository's About box is enough.

- [dssg-nyc.github.io](https://github.com/dssg-nyc/dssg-nyc.github.io)
- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)
- [lescc-hackathon](https://github.com/dssg-nyc/lescc-hackathon)

### Choose a license

There is no license file, so nobody outside the team may reuse the code, another DSSG project included. Add a LICENSE file; the organization's other repositories use MIT.

- [DSSG-nyc-zaptracker](https://github.com/dssg-nyc/DSSG-nyc-zaptracker)
- [dssg-volunteer-dash](https://github.com/dssg-nyc/dssg-volunteer-dash)
- [FOIA-Fluent](https://github.com/dssg-nyc/FOIA-Fluent)
- [fss-superspeeder-policy-tracker](https://github.com/dssg-nyc/fss-superspeeder-policy-tracker) (private)
- [grant-fundraising-ai](https://github.com/dssg-nyc/grant-fundraising-ai) (private)
- [grantpilot-ai](https://github.com/dssg-nyc/grantpilot-ai)
- [lescc-hackathon](https://github.com/dssg-nyc/lescc-hackathon)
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
