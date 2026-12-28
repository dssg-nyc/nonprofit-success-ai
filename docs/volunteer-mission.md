# The 48-hour mission: design notes

Goal: a volunteer finishes feeling that the work meant something.

| Choice in the product | Why |
|---|---|
| The briefing names the nonprofit and the outcome it needs | Knowing who benefits raised performance and helping in field experiments ([Grant 2008](https://faculty.wharton.upenn.edu/wp-content/uploads/2012/05/Grant_JAP2008b_TaskSignificance%5B1%5D.pdf)) |
| Each stage has a clear goal and two checkpoints the team ticks | Job design (autonomy, feedback, a whole task) is linked to volunteer motivation and satisfaction ([Millette and Gagne 2008](https://selfdeterminationtheory.org/wp-content/uploads/2014/04/2008_MilletteGagne_ME.pdf)) |
| The last stage is a handoff, and the finale asks for it | Projects do not continue by themselves; preparation and intent matter ([Nolte et al. 2020](https://dl.acm.org/doi/10.1145/3415216)) |
| A deliberate, warm ending: stamp, thanks, one kind word to a teammate, certificate | How an experience ends weighs on whether volunteers come back ([PNAS 2022](https://www.pnas.org/doi/full/10.1073/pnas.2204460119), a study of crisis counselors, so applying it here is our inference) |

## Rules

- Spy-mission mood only. No film characters, names, logos, music or imagery.
- No invented impact numbers. The certificate says what is known: the person was on a team
  in a 48-hour sprint for a named nonprofit.
- Staff assign the nonprofit; the database keeps the clock.
- The impact sentence uses a few words staff write from the project requirements in the
  nonprofit's grant application (`Project_Requirements__c` on the Salesforce Lead; the portal
  does not read it back). Blank, placeholder or over-long text leaves the sentence off.
  Set it when assigning: `assign_volunteer_mission(code, nonprofit, objective, effort)`.
- The signature image is never committed or served publicly. Upload it to the private
  `certificate-assets` bucket as `signature.png` (created by `0016_volunteer_missions`).
- Live for assigned teams (`VITE_MISSION_ENABLED=false` turns it off). `/mission-preview`
  is on the test site only.

## Not built yet

A list of teams for staff (they paste a team's invite link on `/admin/missions`), shared checkpoint
ticks, attendance checks, and a public page to verify a certificate id.
