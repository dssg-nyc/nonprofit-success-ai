# Personal data inventory

Issue #99. Every place personal data goes in the partner portal, checked against the code
on 2026-12-30. Read this before adding a column, a log field, a prompt field or an outside
service.

**The rule (#28):** people live in Salesforce. Portal tables hold `salesforce_*_id`
references and ids from Supabase Auth, never a name, email, phone number or address.

**The result:** the rule holds for the tables, the logs and `agent_runs`, with three
exceptions listed under [Gaps](#gaps). Two of them are on the intake path that has no
caller in the portal today and is replaced by #95.

"Personal data" here means anything about an identifiable person: applicant contacts,
volunteers, DSSG staff. An organization's name or EIN is not personal data, and both are
kept in the portal.

## Where personal data is kept

| Place | What it holds | Who can read it | Kept for |
|---|---|---|---|
| **Salesforce** (system of record) | Applicant contact: name, email, title. Volunteer Lead: name, email, LinkedIn link, profile answers. Every application answer | DSSG's Salesforce users | Salesforce's own settings. Not set by the portal |
| **Supabase Auth** (`auth.users`) | Sign-in email, password hash, sign-in times and IP | Service role only. No API role can list users. A session sees its own email | Until the account is deleted. No deletion process exists yet |
| **Browser** (`localStorage`) | The Supabase session token, and UI state keyed by user id (checked quests, tour seen, language) | That browser | Until sign-out or cleared |

## Where personal data passes through

Nothing in this table keeps the data.

| Path | What passes | Goes to | Code |
|---|---|---|---|
| Volunteer intake | Name, LinkedIn link, profile answers, the account's email, a reCAPTCHA answer | Salesforce Web-to-Lead, straight from the route | `api/volunteer-lead.ts` |
| Application intake (no caller, #89) | Contact name, email and title | Salesforce Contact and Lead | `api/route-intake.ts`, `api/_salesforce.ts` |
| Scout routing, old intake route (no caller) | Contact name and title, in memory | The model provider. See gap 1 | `src/agents/scout/schema.ts` |
| Scout routing, Lead poll (#95) | The contact's title. The name, email and phone are not read from the Lead | The model provider, then back to the Lead | `api/scout-poll.ts` |
| Website mission read (no caller) | Nothing personal is sent. The applicant's site is fetched | The applicant's own website | `api/_website.ts` |
| Nonprofit lookup | Organization name or EIN | ProPublica Nonprofit Explorer | `api/_propublica.ts` |
| DSSG website application form | The whole application | Salesforce Web-to-Lead. Outside this repo | n/a |
| Page views (#145) | No name, email, user id or role. The route with ids and invite codes replaced by their names (`/business/:id`), no query string and no fragment; the site a visitor came from, when it is another site; and what every web request carries: IP address and browser | Vercel Web Analytics, same host as the portal. No cookie. Vercel's documentation (read 2026-12-30) says a visitor is identified by a hash made from the incoming request, that the visitor session is discarded after 24 hours, and that what it records is not tied to an individual or an IP address; its list of stored fields has no IP address, though the country it stores is derived from one. It does not say in so many words that the IP address is never kept. On our plan (Hobby) the counts are guaranteed to be stored and viewable for one month, and Vercel may keep them longer; the plan includes 50,000 events a month, and past that Vercel collects for 3 more days and then pauses for 7, at no charge | `src/lib/pageView.ts`, `src/components/PageViews.tsx` |

## What the portal tables hold

No table has a column for a name, email, phone number or address of an applicant or a
volunteer. The columns below are the ones that hold text a person typed, or that describe
a person.

| Table | Column | What it is | Risk |
|---|---|---|---|
| `users` | `salesforce_contact_id`, `role` | An id and a role | None |
| `scout_intakes` | `salesforce_contact_id`, `salesforce_lead_id` | Ids | None |
| `scout_intakes` | `problem_description`, `current_systems`, `timeline`, `scale`, `review_notes` | Free text about the organization | A person could be named in it |
| `scout_intakes` | `rationale` | Scout's reasons | **Holds the contact's name and title. Gap 2** |
| `architect_assessments` | `q3_poc` | "Role of the point of contact (a role, not a name)" | A role since 2026-12-30; older rows may hold a name. **Gap 3** |
| `architect_assessments` | Other `q*` answers | Free text about the organization | A person could be named in it |
| `engagements` | `notes` | Staff notes | A person could be named in it |
| `communications`, `chronicle_drafts` | `subject`, `body` | Drafts. Envoy's greet "the {organization} team", not a person | A staff edit could add a name |
| `journey_status` | `contact_name`, `contact_role` | The DSSG contact's first name and role, shown to the partner | Staff data, kept on purpose (#90) |
| `journey_status` | `reason` | Staff-written reason, shown to the partner | A person could be named in it |
| `feedback_responses` | `working`, `improve` | Survey free text. The form asks people to leave names out | A person could be named in it |
| `volunteer_teams`, `volunteer_team_members`, `volunteer_missions` | User ids, an organization name, an objective | No names | None |
| `lesson_progress`, `learning_profiles`, `learning_memberships`, `journey_quests` | User ids, slugs, dates, a role | No payment data. Givebutter holds it | None |
| `idempotency_claims` | A key and a user id | Deleted or abandoned after 60 seconds | None |
| `training_*` (0017) | A salted hash of an invite email; region, time zone, free hours, attendance, written work, quiz answers and help notes (may include an accommodation request). People are numbers | The email itself is not kept. Consent notice before joining (0021). Help requests deleted 90 days after a cohort ends, the rest 12 months after, both by hand | Medium |

## Logs

Server logs go through `src/observability/log.ts`. Its field set is closed: ids, codes,
numbers, a model name and one short provider message (`detail`, capped at 200
characters). There is no field for an error object, a prompt, a row or a request body, so
none of them can be logged. Salesforce calls log the step and a code. The website reader
logs a status and never the address.

Two things sit outside that guard:

- **Vercel request logs** record the URL. `GET /api/nonprofits/search?q=` puts an
  organization name in it. No route puts personal data in a URL.
- **Log retention** is whatever the Vercel plan gives. The 30-day target is D44, not done.

## `agent_runs`

One row per model call: agent, model, prompt version, status, error code, token counts,
duration, cost, HITL tier, and optional engagement and organization ids
(`src/observability/recorder.ts`). There is no column for prompt text or model output.

## Model prompts

| Agent | What the prompt carries | Personal data |
|---|---|---|
| Scout | Scale, need, problem, systems, timeline, registry record, and the contact: title only from the Lead poll, **name and title** from the old intake route | **Yes, on the old route. Gap 1** |
| Architect | Organization name and six free-text answers. Not `q3_poc` | Only if someone typed a name |
| Envoy | Organization name, plan title, cadence, concerns | Only if someone typed a name |
| Chronicle | Organization name, objectives, success criteria, event summaries, outcomes | Only if someone typed a name |
| Pulse | No model | None |

Emails are never sent to a model. The website's mission text is never sent to a model.

## Webhooks

The portal has no webhook receiver, so there is no staging table and nothing to list. A
Givebutter webhook is planned for memberships (`docs/learning-hub-open-questions.md`). When
it is built, it should keep the user id, status and date, and drop the payload.

## Eval fixtures and reports

`src/evals/fixtures/` holds made-up organizations and contacts. Keep it that way: never
copy a real application into a fixture. Eval reports under `src/evals/reports/output/`
print fixture inputs and model output, so the same rule covers them.

## Gaps

1. **Scout sends the contact's name and title to the model.** `routingInputFromForm()`
   builds `contact_name_role` as "Name, Title" and the prompt prints it. The new Lead
   poll (`routingInputFromLead()`) sends the title only. The gap closes when the old
   intake route is removed (#95).
2. **Scout's rationale stores the contact's name.** The fallback's readiness sentence
   quotes `contact_name_role`, and the model's rationale can repeat it. Both are saved to
   `scout_intakes.rationale`. The Lead poll writes no portal row, so this also closes with the old route. No row can be created from the portal
   today (#89), so no new data is landing.
3. **`architect_assessments.q3_poc` stored a name.** Narrowed 2026-12-30 (#137): the form
   now asks for the contact's role, not their name, and the suggestion from the intake
   carries the role only. Still open: it is a free-text box, so a name can be typed, and
   rows written before this change may hold one. Those rows need a one-time review on the
   hosted database (`docs/operations.md`, "After the pilot gate").

Also open, and not gaps in the code:

- **Free text.** Any text box can hold a name. Only `feedback_responses` warns the writer.
- **Account deletion.** There is no process for deleting a person's `auth.users` row and
  the rows keyed to it on request.
- **Retention.** No retention period is set for Auth, logs or free-text columns, except Training (see its row; deleted by hand).
