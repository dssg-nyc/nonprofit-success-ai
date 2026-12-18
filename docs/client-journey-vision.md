# Client journey vision: make the pro bono journey enjoyable

Status: Phases 1–4 built (2026-12-18; #87, #88, #89, #90). Remaining: V10 team invites and the invite email, which wait for the Vercel trigger work. Builds on
[client-success-journey.md](client-success-journey.md).

## The problem with today's journey

1. **Two intake forms.** The website sends a nonprofit to DSSG's Google Form, and the portal asks
   the same questions again at `/apply`. Filling out the same form twice is the fastest way to lose someone.
2. **Long, silent waits.** Most stages wait on a human (review, scheduling, the ethics committee).
   The map says "You are here", but it never says what is happening now, how long it usually takes,
   or who acts next.
3. **Stage names are our jargon.** "Budget Check" and "Data Ethics Committee" describe our process,
   not what the nonprofit gets.
4. **The client has nothing to do between meetings.** The work that would make the engagement
   go well (finding the data, naming a decision-maker, thinking about consent) is never asked for
   until a meeting needs it.
5. **No sense of progress or payoff.** A bar of eight steps moves only a few times a year.

## Principles

- **Fun comes from progress you can see, not from pressure.** No streaks, hearts, leaderboards or
  loss-aversion mechanics. Nonprofit staff are busy, and making them feel guilty does not help them.
- **Every celebration marks real progress.** Confetti for a stage DSSG actually advanced, or a
  readiness quest the team actually finished. Nothing for just opening the page.
- **Sound is opt-in and muted by default.** All motion respects `prefers-reduced-motion`.
- **The client always knows the next human.** Every waiting state names who acts next and what usually happens.
- **No PII in the app schema** (#28). Quest answers are booleans and short labels, never data about people.

## The vision, piece by piece

| # | Piece | What the nonprofit sees |
|---|---|---|
| V1 | **One intake** | The website links straight to `/apply` (or the Google Form is retired). Apply is the only form. |
| V2 | **"What's happening now" panel** | On the journey page: what is happening at the current step, the typical wait, and who acts next. |
| V3 | **Outcome-based stage names** | "Meet your DSSG team", "Make sure it's doable", "Protect your community's data", "Shape your project", "Ready to build". |
| V4 | **Readiness quests** | 3–4 short tasks per stage the team can do while waiting, with a progress ring. They make the next meeting faster. |
| V5 | **A project brief that grows** | Quest answers and Apply answers become a one-page brief that fills in as they go, shareable with their board. |
| V6 | **Learn while you wait** | Each waiting stage suggests 1–2 free prompts from the Prompt Library that fit that stage. |
| V7 | **A human on the map** | The assigned DSSG contact's first name and role on the current step (Salesforce-backed, no PII stored here). |
| V8 | **Milestone celebrations** | A short confetti burst and an optional chime when a stage completes. Muted by default. |
| V9 | **Trail map** | The step list becomes an illustrated path with checkpoints. The current checkpoint pulses gently. |
| V10 | **Team progress** | Invite a colleague; quests show who finished them. A shared win, not a competition. |
| V11 | **Post-hackathon wrap-up** | What was built, who built it, and how to keep it running. A thank-you, not a sales step. |
| V12 | **A kind "not right now"** | A redirected or declined application gets a clear reason, the Prompt Library, and a way to reapply. |
| V13 | **Funnel metrics** | Time in each stage and drop-off per step on a staff view, so the waits from problem 2 can be measured and shortened. |

## Decision (2026-12-18, #88)

The intake form moves to the DSSG website, and each applicant gets an automated email inviting them to
create a portal account. The journey map starts at **Application & review**; "Create your account" and
"Validate your nonprofit" are no longer client steps. The invite email and linking the invited account to
its application are follow-up work.

## Phases

### Phase 1: clarity and something to do (no new tables)

- **V3**: outcome-based titles for the five engagement steps. The step ids and lifecycle stages
  are unchanged; only the client-facing copy changes. Staff screens keep the internal names.
- **V2**: each step gets `happeningNow`, `typicalWait` and `nextHuman` copy, and `/journey` shows them
  for the current step.
- **V4**: 3–4 readiness quests on each engagement step page, with a progress ring on the journey page.
  Checked state is kept in the browser (per user, per step) for now. Phase 2 moves it to a table.
- **V1, the part the repo can do**: `/apply` tells a nonprofit that already filled out the Google Form
  that they can skip ahead. **Retiring the Google Form is a DSSG decision outside this repo.**

### Phase 2: memory and payoff

- A `journey_quests` own-row table (migration, RLS, pgTAP), replacing browser storage.
- V5 brief, V6 suggested prompts per stage, V8 celebrations and opt-in sound.

### Phase 3: people

- V7 contact on the map (needs the Salesforce REST integration, #52), V10 team invites,
  V12 redirect/decline screen (needs a client-visible decision on `scout_intakes`).

### Phase 4: polish and measure

- V9 trail map, V11 wrap-up, V13 funnel metrics view.

## What was built (#90)

- **Quest trail** (V9): `/journey` opens on a parallax hero, then a winding path that draws itself as the client
  scrolls. An explorer marker walks the path and stops at the current stage; cards slide in, landmarks float,
  scenery drifts. Everything is static with "reduce motion".
- **Saved quests** (V4): `journey_quests` (0013_journey). Checks made in the browser before 0013 upload once.
- **Celebrations and sound** (V8): a ding per quest, a run when a stage's quests are done, a fanfare and confetti
  for each stage DSSG completed since the last visit, a finale at the end. Sound is on by default with a mute
  toggle; synthesized in the browser, no audio files.
- **Learn while you wait** (V6): two Prompt Library prompts per stage, copyable in place.
- **Project brief** (V5): `/journey/brief`, printable.
- **Decision screen** (V12) and **DSSG contact** (V7): from `journey_status`, set by staff in the new
  **Journeys** tab of Admin Review (`/admin/journeys`), which also shows time in each stage (V13).
- **Wrap-up** (V11): shown when every stage is done.

Not built: **V10 team invites** (needs invite email sending and shared access to a business) and the automatic
applicant invite (#88). Both wait for the trigger work.

## Map styles (#91)

The journey map has a neon, 80s-arcade look in Data Diplomats colours: orange is where you are, green is
cleared, blue is still ahead, sand is the sun and the station notes. A **Map** dropdown in the hero offers two
styles on the same scroll engine:

- **Neon subway** (default): the Pro Bono Line. One straight line, each stage a station, a train of light
  that rides the lit line and parks at the current stop. 8-bit square-wave sounds; a door chime for quests.
- **Space voyage**: a winding orbit, each stage a planet, a rocket that flies to the current planet over a
  drifting starfield. Soft sine sounds; a sonar ping for quests.

The choice is remembered per member on this device (`dssg.journeyMap.v1.<user id>` in localStorage), not
in the database. Stages, quests, progress and celebrations are the same in both. Code:
`src/components/client/mapTheme.ts`, `MapThemePicker.tsx`, `QuestHero.tsx`, `QuestTrail.tsx`,
`trailGeometry.ts` (`layoutFor`), `sound.ts` (`setSoundPack`).

## Open questions

1. Will DSSG retire the Google Form, or point the website at `/apply`? (V1)
2. Are the typical waits in phase 1 right? They are estimates until V13 measures them.
3. Who owns the quest copy: programs staff or the portal team?
