# Product

What the DSSG Success Portal is for and the standard it is held to. How it is built lives in
[README.md](README.md) and [CLAUDE.md](CLAUDE.md), how it looks in [DESIGN.md](DESIGN.md),
and how it protects people in [SECURITY.md](SECURITY.md).

Lines marked **(draft proposal)** are not settled. Change them in a PR.

## North star

The best tech volunteer experience in the world: 48 hours of gamification, with a team of
volunteers hacking for social good.

## Who it serves

| Who | What they need from the portal |
|---|---|
| Nonprofits | Know where their application or project stands, who acts next, and what to do now |
| Data diplomats | Scope the work, guide the team, hand it off **(draft proposal)** |
| Volunteers | Join with friends, know the goal of each stage, ship something real |

DSSG staff review applications and run the engagement behind these three.

## The volunteer sprint

- 48 hours, in five stages: Kickoff, Set up, Build, Test, Ship (`src/lib/volunteerSprint.ts`).
- Teams of up to five. An invite link brings friends onto a team.
- The end of a sprint is enforced on the server. A browser clock is for display only.

Built today: the volunteer home, the stage plan and team invites. Not built yet: a real
volunteer role, diplomat assignment, Start and the server clock ([#108](https://github.com/dssg-nyc/nonprofit-success-ai/issues/108)).

## Product rules

- **No made-up data.** No invented metrics and no placeholder people on any page a user sees.
  An empty state says it is empty.
- **A person decides.** Partner-facing actions from an agent wait for human approval at the
  right tier, and every agent path has a deterministic fallback.
- **Small, checked steps.** A fresh branch, green checks, one improvement at a time.
- **Verify what you ship.** Look at the change at phone and desktop widths, then check it
  again on the deployed site.
- **Stay out of the way.** Prompts such as the monthly check-in are skippable, shown at most
  once a month, and kept off pages with a job of their own.
- **No new paid services** without the owner's yes. The running budget in [PRD.md](PRD.md)
  is under $50 a month.
