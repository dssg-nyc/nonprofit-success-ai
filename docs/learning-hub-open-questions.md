# Learning Hub: open questions and decisions needed

Issue #82. This lists every question about the Learning Hub that is still unanswered, what
was built in the meantime, and what each answer would unlock. Last updated 2026-12-09.

Proposal doc: https://claude.ai/artifact/DwygFnjQCzw42WPAzq9eYN

## Decisions needed before launch

### 1. Can members' pasted text go to Google's model? (AI coach)

**Asked:** phase 3. **Owner:** program lead and whoever owns the AI use policy.

The "Try it here" coach (`POST /api/coach-review`) sends the text a member pastes to the
same Gemini model the other agents use.

**Decided 2026-12-09: AI is off for now** so no tokens are spent. The model call runs
only when the server env `COACH_AI_ENABLED=true` is set; by default every member gets
the non-AI checklist review. Turning it on later is that one setting, no code change.

**Built in the meantime:**
- Text that contains an email address, phone number or SSN is screened twice, once in
  the browser and once on the server. It is never sent to the model.
- With no model key set, the coach runs in non-AI mode only. Each checklist item becomes
  "check this yourself", and unfilled [brackets] are flagged.

**Options:**
- Keep the coach as built.
- Turn the AI off, by leaving `GOOGLE_GENERATIVE_AI_API_KEY` unset or adding a
  coach-only switch.
- Accept only text with no personal details. This is already the case.

**Also confirm:** that Google's terms for the account in use do not train on API
inputs.

### 2. Which email service sends the monthly digest?

**Decided 2026-12-09: deferred.** No digest for now.

**Asked:** phase 3. **Not built.**

Supabase Auth email is meant for login and password reset only, not newsletters.

**Options:**
- **Resend** or **Postmark.** Either needs a server-only API key, a verified sending
  domain (SPF/DKIM), and an unsubscribe link and footer.
- **Google Workspace**, sending as the DSSG account. Free, but sending limits are low
  and unsubscribe must be handled by hand.

**Once decided:**
- Add a Vercel Cron route that builds each member's digest: next lesson, badges, hours
  saved and upcoming workshops.
- Add an opt-in column, so the default is no email.

**Open sub-question:** members' email addresses live in Supabase Auth, and the
Salesforce contact is the system of record (#28). Which one is the source for the
mailing list?

### 3. How do members join cohorts?

**Decided 2026-12-09: deferred.** No cohorts for now.

**Asked:** phase 3. **Not built.**

**Options:**
- **Staff create a cohort and add members.** Simple, but it needs a staff screen for
  picking people, which shows member identities.
- **Members join with a code that staff hand out.** Needs one database function that
  looks up a code without listing every cohort. That function would also have to be
  added to the routine allow-list in `core.test.sql`.

**What a cohort shows:** the group's shared progress, with counts only. The same rule as
the impact page applies: groups under 5 show "fewer than 5".

### 4. Salesforce sync of learning progress

**Decided 2026-12-09: wait** for the real Salesforce connection; nothing built against the stand-in.

**Asked:** phase 4. **Not built.**

`api/_salesforce.ts` is still a local stand-in, and no real Salesforce connection exists
yet.

**Before anything can sync:**
- **Which object holds it?** Options are custom fields on Contact (lessons completed,
  hours saved, badges), a custom `Learning_Progress__c` object, or Campaign membership
  per track.
- **Who triggers the sync?** A nightly cron, or a write on each lesson completion.
- **The link:** members need a `users.salesforce_contact_id`. Today it is set out of
  band and is often null.

### 5. Spanish: native review, and which tracks next

**Asked:** phase 4.

- AI Foundations, the required track, is translated. The lesson page shows an
  English/Español switch and a "translation in review" note until
  `ES_TRACKS[track].reviewed` is set to true.
- **Needs:** a native Spanish speaker, ideally someone who works with the communities
  DSSG serves, to review `src/components/learn/i18n/es.ts`.
- **Then:** which track is translated next? The rest of the page (hub, menus, skills
  check) is still English only. Translating the whole interface means adopting an i18n
  library, which is a larger change for its own issue.

### 6. Workshop calendar and office-hours links

**Asked:** phase 1.

These public environment variables are not set yet, so the hub shows "The workshop
schedule is being set up":
- `VITE_WORKSHOPS_CALENDAR_EMBED_URL`: from Google Calendar, go to Settings → the
  workshop calendar → Integrate calendar → Embed code, and copy the `src` URL. The
  calendar must be public, or shared with members.
- `VITE_OFFICE_HOURS_BOOKING_URL`: a Google Calendar appointment schedule link.

**Decide:** should the workshop calendar be public, or a separate calendar holding only
public events? The dssgnyc@gmail.com main calendar may hold private events.

### 7. Who counts as staff for the impact page?

**Asked:** phase 4.

**Decision made:** the impact page (`/learn/impact`, migration `0011_learning_impact`)
reads every member's progress only when `users.role = 'admin'`. It deliberately does not
use `is_admin()`, which is true for an owner of *any* organization, partner orgs
included.

**Confirm:** that every DSSG staff member who needs the page has `users.role = 'admin'`.
That role is set with the service role, outside the app.

**Related, outside this issue:** other features that use `is_admin()` may be letting
partner-org owners act as admins. This should be reviewed separately.

### 8. Videos

Every lesson has an optional `watch.videoUrl`, and all of them show "Video coming soon".

**Decide:**
- Who records the videos?
- Where are they hosted (YouTube unlisted, or Google Drive)?
- Are captions required?

## Before deploying what is built

- Apply migrations `0009_learning`, `0010_coach` and `0011_learning_impact` with
  `supabase db push --remote`. Until then, progress does not save.
- The pgTAP files `learning`, `coach` and `learning_impact` have not run locally (no
  Docker in the build session). CI's `db-test` job runs them.
