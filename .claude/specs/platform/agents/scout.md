# Scout Agent
**Plate:** C3.1 in docs/nonprofit-success-system-design.html
**Status:** see `roadmap.md` D1, D7, D23 (built), D14, D26, D42 (open) — build state lives only in the registry and in CLAUDE.md
**PRD sections:** §5, §6, §7, §9 CF1

> Engineering note: the deterministic router is `src/agents/scout/routing.ts`, the model
> path `src/agents/scout/model.ts`, served by `api/route-intake.ts`. `ScoutIntakeForm.tsx`
> POSTs the whole form there (`ScoutIntakeRequest`); the route routes it (model, else the
> heuristic with the flag "Routed by the deterministic fallback — model unavailable
> (<code>)", which the review queue shows) and files it through `submit_scout_intake()`
> (0007; `service_role`-only since 0018, called by the route through `api/_intakeWriter.ts` as `submit_scout_intake_keyed()`, 0019) — the browser never writes `scout_intakes`. `scout_routing_pass_rate` is gated at
> 1.0 over 21 cases.

## Responsibility

Routes nonprofit intake submissions into service buckets with confidence and readiness
scoring, and extracts structured facts (decisions, action items) from partner-org meeting
transcripts.

## §1 Intake

**Trigger:** a prospective partner org submits the ~10-question intake form,
`src/components/ScoutIntakeForm.tsx` (retargeted from the original spec's Tally form).

**Inputs:** the intake answers — org context, current data practices, the three scored
signals below, and free-text fields for wish-list/worry/blockers (same shape Architect's
CSA later expands on).

**Outputs**, written to `scout_intakes`:

1. **Bucket** — one of five: `Data Infrastructure`, `Analytics & Insight`,
   `ML / Predictive`, `Tooling & Automation`, `Advisory / Strategy`. Advisory is a
   first-tier bucket, not a catch-all fallback — an org can land there directly.
2. **Confidence** — how sure the routing is, independent of bucket.
3. **Composite signal** — `Ready` / `Conditional` / `Not Ready`, and a recommended
   onboarding kit.

### Three readiness dimensions

Scored from the intake answers (`src/agents/scout/routing.ts`):

- **POC score** — is there a named point of contact who can actually unblock work.
- **Clarity score** — how well-formed the org's own ask is.
- **Foothold score** — whether DSSG has any existing relationship or context to build on.

### Routing algorithm

`routeScoutIntake()` in `src/agents/scout/routing.ts` is the deterministic fallback and runs
the same three-step process the model path also produces. On the model path
(`src/agents/scout/model.ts`, prompt `scout-routing-0.07` — the tiebreak, foothold floor and confidence rule in the heuristic's own words, R17; 0.06 states the floor as a prohibition above the tiebreak, adds a worked example per shape run 2 missed, and has the rationale name the intake detail instead of quoting a score, R18; 0.07 adds the IRS registry line inside the partner-data block and the registry rule above the tiebreak, R19) only step 1 is the model's: code
scores readiness first (`scoreReadiness()`, the same rubric as the fallback) and hands the
three scores and the signal to the model as facts; the model returns bucket, confidence,
rationale and flags; `enforceRoutingRules()` then nulls a `something_else` bucket and caps a
re-bucket at Low confidence before the tier is derived. *(0.02 asked the model to score
readiness: 7 of its 10 fixture misses were a `Ready` the rubric did not give.)*

1. **Bucket assignment** — Q6 sets the bucket hypothesis; Q7 free-text cross-checks via
   keyword match; Q5/Q8 break ties when Q7 is ambiguous.
2. **Confidence bucketing** from how cleanly the answers matched.
3. **Readiness** from POC/clarity/foothold — see the composite rule below.

### The IRS registry record (R19, D50)

`api/route-intake` looks the applicant up in the IRS registry (ProPublica Nonprofit
Explorer, `api/_scoutRegistry.ts` over the D49 upstream helpers — same process, no HTTP
hop) before routing: by EIN when the form gave one, else by name, where a match is a single
hit or a hit whose normalised name equals the org name. The reduced record
(`ScoutRegistry`: EIN, name, city/state, NTEE, 501(c) subsection, revenue, assets, newest
filing year, `source: 'propublica'`) reaches both paths as `ScoutRoutingInput.registry` —
`undefined` means no lookup (evals, demo, an ambiguous or unavailable lookup), `null` that
the lookup found nothing. Both paths apply one rule:

- **Readiness is untouched.** The record never changes a score, the signal or the tier.
- **Tiebreak only.** When the description is ambiguous and the applicant's own `scale`
  matches neither org-size signal, registry revenue stands in: `>= $1,000,000` reads as a
  larger org, `< $250,000` as a small one, anything between says nothing. Text wins.
- **Flags for the reviewer:** no record matched; a subsection other than 501(c)(3); the
  newest filing older than three years; no filing on record.
- **One rationale sentence** names the record ("IRS records list …") with no numeric score.

The route files the record and the lookup status (`matched` / `not_found` / `ambiguous` /
`unavailable` / `skipped`) on the row (0011); the intake card shows the matched name and
EIN beside what the applicant wrote, so a wrong name match is visible. The lookup can
never fail the intake: any upstream failure is `unavailable` and routing proceeds without it.

`something_else` primary_need bypasses auto-bucket entirely: `bucket = null`,
`confidence = null`, `hitlTier = 'L3'` always.

### The composite rule — POC is decisive in both directions

`compositeSignal(poc, clarity, foothold)` in `src/agents/scout/routing.ts`, evaluated in this
order:

```ts
const sum = poc + clarity + foothold;
if (poc === 1 && sum > 3) return 'Not Ready';
if (poc === 1 || clarity === 1 || foothold === 1) return 'Conditional';
if (sum >= 7) return 'Ready';
return 'Conditional';
```

**Point of contact is the decisive dimension, and it cuts both ways.** A strong POC can
carry readiness even when clarity and foothold are weak; a floor POC routes `Not Ready`
however well-formed the rest of the intake is — because nobody can unblock the work.

**The one exception is the all-floor intake** (`poc = clarity = foothold = 1`, hence
`sum === 3`). That pattern reads as a thinly-filled form from a small org, not as evidence
the org itself is unready, so it stays `Conditional` for a human to read. This is why the
first rule tests `sum > 3` rather than `poc === 1` alone.

A floor in clarity or foothold — but not POC — is `Conditional`: incomplete information
about an org that does have someone who can act on it.

Ties default to `Conditional`, never `Ready`; the tiebreaker is deliberately conservative.

Over the 27 possible score combinations this yields 7 `Ready`, 8 `Not Ready`, and 12
`Conditional`.

**Resolved 2026-08-21 — `'Not Ready'` was structurally unreachable.** The previous
implementation returned `'Conditional'` the moment any dimension scored `1`, before the
`sum <= 4` check that would have selected `'Not Ready'` — and `sum <= 4` with no floor
score is impossible, so that branch was dead code. Every intake that should have routed
`Not Ready` landed on `Conditional`. The fix above is ported from the prototype's
`scout/routing.ts`, where both the decisive-POC rule and the all-floor exception are
pinned by golden fixtures. Closes D10.

### HITL tiering

`hitlTier` is derived server-side — never model-supplied:

- **L2** — `confidence === 'High' && composite_signal === 'Ready'`: the routing result is
  surfaced to staff as a done decision, reversible.
- **L3** — everything else (low confidence, `Conditional`, `Not Ready`, or
  `something_else` bypass): drafted for a human reviewer who approves before the org
  moves forward.

The prior `scout-build-spec.md` §3 described a third tier (L4, auto-decline for very-low-
signal intakes). This was not implemented — `src/agents/scout/routing.ts` has no third queue
and its own comment confirms an L2/L3 split only. Carried as a dropped requirement in the
trace.

## §2 Meeting Intelligence

**Trigger:** a transcript is captured for a partner-org meeting (calendar-linked, per the
n8n reference flow being ported).

**Model call contract** (targeting `api/route-intake.ts` via Vercel AI SDK
`generateObject`):

- **System prompt contract**: extract only what the transcript actually states; do not
  infer intent, and do not fabricate an assignee or due date when the transcript doesn't
  name one.
- **Output schema** (`additionalProperties: false` — the model may not add fields):
  - `decisions[]`: `{ statement, certainty }`
  - `action_items[]`: `{ description, assignee, due_date, certainty }`
- **Error contract**: `stop_reason === 'refusal'` and `stop_reason === 'max_tokens'` are
  both hard failures — neither is treated as partial/best-effort. A refused or truncated
  extraction produces no `extracted_facts` rows rather than an incomplete set.

### Baseline model (Q1)

The shipped model is the **two-type model** (`decisions` and `action_items`), matching
what the prior n8n flow actually extracted. This resolves U4: the full 11-type fact
taxonomy referenced in earlier planning docs is a documented extension point, not the
baseline. Widening from two to eleven types is future scope, not assumed here.

### Storage

- **`meetings`** row: `nonprofit_id`, `title`, `meeting_date`, `transcript`.
- **`extracted_facts`** row, one per decision/action item: `meeting_id`, `nonprofit_id`,
  `fact_type`, `statement`, `assignee`, `due_date`, `certainty`.

**The transcript is restricted data — never logged.** Anywhere the extraction pipeline
handles the transcript body (request construction, error paths, retries), it must not
appear in logs. Hard constraint, not a style preference.

### Downstream

Action items with a `due_date` feed calendar-reminder logic — a reminder is scheduled per
dated action item; items without a `due_date` are surfaced to staff without a reminder
rather than defaulted to one.

## §3 Deterministic fallback

`src/agents/scout/routing.ts` is the required deterministic fallback for intake routing. It is
not a stub waiting to be replaced — `/api` falls back to it when the real model call
fails, and it stays in the path permanently. The fallback must produce the identical output
shape as the model path — a drop-in swap, not a degraded path.

Target: moves to `src/agents/scout/routing.ts` with tests. No tests exist yet.

## Contract

- **Input:** `ScoutRoutingInput` — `scale`, `primary_need`, `primary_need_other?`,
  `problem_description`, `current_systems`, `contact_name_role`, `timeline`,
  `registry?` (`ScoutRegistry | null`, set by the route from the IRS lookup, R19). The
  request (`ScoutIntakeRequest`) may also carry an optional `ein`; it is a lookup hint,
  never stored as an answer
- **Output:** `ScoutResult` — `bucket` (ScoutBucket | null), `confidence`
  (High/Medium/Low/null), `rationale`, `poc_score`, `clarity_score`, `foothold_score`
  (each 1|2|3), `composite_signal` (Ready/Conditional/Not Ready), `flags[]`,
  `hitlTier` (L2|L3)
- **Side effects:** `submit_scout_intake()` (0007) writes one `scout_intakes` row
  (intake fields + computed output fields) and fills the routing provenance columns
  (`routing_source` `ai`/`derived`, `routing_run_id`, `routing_model`,
  `routing_prompt_version`, 0001_core) from the linked `agent_runs` row; review fields
  are written later by admin, and the registry record + lookup status (`registry`,
  `registry_lookup`, 0011) are copied from the route's lookup. The route answers
  `{ ...ScoutResult, intakeId, routingSource, registry, registryLookup }`.

## Rules

- `hitlTier` is derived server-side: `L2` iff `confidence === 'High' && composite_signal === 'Ready'`; `L3` otherwise. The model schema must never include `hitlTier` as a field to generate. The tier that is *filed* is derived again inside `submit_scout_intake()` from the linked `agent_runs` row (service-role written): `L2` only if that run is a Scout success recorded as `L2` and the result is still High + Ready; everything else, including every fallback-routed intake, is `L3`. Neither the browser nor the route can pass a tier.
- `composite_signal` is derived from the three scores, not generated by the model, and since prompt 0.03 the three scores are not generated by the model either (`scoreReadiness()` in `routing.ts`; `scoutModelSchema` omits them). Evaluated as in the composite rule above: POC = 1 with sum > 3 → Not Ready; otherwise any score of 1 → Conditional.
- A bucket other than the stated need's default is never High confidence (the description-wins rule gives it Low). `enforceRoutingRules()` in `model.ts` caps such an answer at Low with a flag, so a re-bucket cannot reach `L2` whatever the model returns.
- `something_else` primary_need bypasses auto-bucket entirely: `bucket = null`, `confidence = null`, `hitlTier = 'L3'` always.
- The IRS registry record is evidence for the reviewer, not for the router: it moves a bucket only as the org-size stand-in in the tiebreak, and only when the applicant named no size; it never changes readiness or the tier; a missing record is a flag, never a lower confidence. Both paths apply the rule (`routing.ts` and prompt 0.07), and the record is only ever fetched server-side — the browser never calls ProPublica and cannot supply a record (the RPC takes it from the route, which looked it up).
- `/api/route-intake` requires a Supabase bearer token. The applicant has no account, so `ScoutIntakeForm` signs them in anonymously first (Supabase Auth, rate-limited per IP; no `users` profile is created — 0001_core) and the SPA treats that session as signed out. No token, or a failed route → nothing is filed and the form shows an error; the applicant is never thanked for an application that does not exist. Each session also has an hourly model-call budget (`check_model_budget()`, 0007): the budget is counted first, before any other work. A session past its own `MODEL_CALLS_PER_HOUR` is refused with 429 `model_budget_exceeded` (it has cost nothing); a spent global daily ceiling (0018), or a budget that cannot be checked, is not the applicant's doing, so the intake is still filed, routed by the deterministic fallback with a `model_budget_exceeded` / `model_budget_unavailable` flag. The request carries a required `idempotencyKey` (claimed before any work, so a retried or doubled submit answers from the intake already filed, 0019) and the whole route runs under one 25 s deadline: 504 `intake_timeout`, or the `deadline_exceeded` fallback flag when too little time is left for the model.
- Intake fields are written once, through `submit_scout_intake()` only (since 0018 executable by `service_role` alone, via `api/_intakeWriter.ts`; without `SUPABASE_SERVICE_ROLE_KEY` the route answers 503 `intake_unavailable`) — `anon` and `authenticated` have no insert grant on `scout_intakes` and cannot call the function. Review fields (`reviewStatus`, `reviewAction`, `finalBucket`, `reviewedBy`, etc.) are admin-only update. `reviewStatus` is `pending` → `needs_info` (parked while the admin asks the applicant something; no action or bucket) → `reviewed` (`approved`/`edited` only through `approve_scout_intake()`; `redirected` = declined, a direct update). A declined intake can be reopened by the same function with `p_reopen` (0010), which is how a declined intake re-enters the pipeline.
- Deterministic fallback must produce the identical output shape as the model path — a drop-in swap, not a degraded path.
- No new Firebase surface area. Screens must retarget to `scout_intakes` (Supabase), not `demoStore`.
- `composite_signal`, the three readiness scores and `hitlTier` are **derived, never model-supplied** — the model call replaces only the deterministic bucket/confidence heuristic; readiness and routing tier stay computed in code, not asserted by the model.
- The transcript (meeting intelligence path) must never appear in logs — not in request construction, error paths, or retries.
- Meeting intelligence: `stop_reason === 'refusal'` and `stop_reason === 'max_tokens'` are hard failures; produce no `extracted_facts` rows rather than an incomplete set.
- Action items without a `due_date` surface to staff without a reminder; no default date is assigned.

## Dependencies

- **Imports:** `src/types.ts` (ScoutBucket, PrimaryNeed, ScoutConfidence, ScoutCompositeSignal, ScoutHitlTier); future: `src/model/` gateway, `src/observability/recorder.ts`
- **Imported by:** Public intake form component; `ScoutReviewQueue` component (staff-facing)
- **Data:** `scout_intakes` and `agent_runs` tables (`0001_core.sql`); `submit_scout_intake()` and `check_model_budget()` (`0007_scout_intake_and_budget.sql`); `meetings` and `extracted_facts` tables (meeting intelligence, not built)

## Delta rows

Cited from [`roadmap.md`](../../roadmap.md) — this spec does not mint numbers.

- **D1** — server boundary `/api/route-intake` — SPECIFIED
- **D7** — move Scout to `src/agents/scout/` + first test suite — SPECIFIED
- **D14** — meeting intelligence (§2) — SPECIFIED
- **D23** — Scout eval suite; the two `compositeSignal` boundary cases land here — GAP
- **D26** — `demoStore` → Supabase retarget for intake form and review queue — SPECIFIED
- **D50** — IRS registry enrichment (`api/_scoutRegistry.ts`, 0011, prompt 0.07, intake card block, 6 eval cases) — BUILT 2026-10-14
- ~~D10~~ `compositeSignal` Not-Ready bug — **BUILT** 2026-08-21, decisive-POC rule ported
  from the prototype. Closed; no registry row needed.

## Test contract

- Golden-set regression: known inputs → known bucket/confidence/composite_signal tuples.
- Boundary cases: one input per bucket (including `something_else` bypass).
- All-floor intake (poc=1, clarity=1, foothold=1): `composite_signal = 'Conditional'` — the
  thinly-filled-form case, deliberately not `Not Ready`.
- Floor POC with anything else above floor (poc=1, clarity=3, foothold=3 and poc=1,
  clarity=1, foothold=2): `composite_signal = 'Not Ready'` — POC is decisive downward.
- Floor in clarity or foothold but not POC (poc=3, clarity=1, foothold=3):
  `composite_signal = 'Conditional'` — not `Not Ready`.
- Distribution guard over all 27 score combinations: 7 `Ready`, 8 `Not Ready`,
  12 `Conditional`. A change that empties any bucket is a regression.
- Q6/Q7 mismatch: Q6 = `analyze_data`, Q7 problem description matches only `ML / Predictive` keywords → re-bucket to ML/Predictive, confidence = Low.
- `something_else` bypass: `bucket = null`, `confidence = null`, `hitlTier = 'L3'` regardless of scores.
- `hitlTier = 'L2'` requires confidence=High AND composite_signal=Ready simultaneously; any other combination yields L3.
- Meeting intelligence: refused extraction → zero `extracted_facts` rows, no partial set.
- Meeting intelligence: action item without due_date → surfaced without reminder entry.

## Open questions

1. ~~D10: is `Not Ready` a dead code path, or should the floor return `Not Ready` when all
   three are 1?~~ **Resolved 2026-08-21 — neither.** POC is decisive in both directions; a
   floor POC routes `Not Ready` unless *every* dimension is at floor, which stays
   `Conditional`. See "The composite rule" above.
2. On staff approval of a scout intake, should the system auto-create a Business + Engagement record, or is that a separate manual step?
3. Meeting intelligence baseline: U4 — the full 11-type fact taxonomy is a documented extension point; when, if ever, does the baseline expand beyond `decisions` and `action_items`?
4. Meeting intelligence input source: transcript capture mechanism and the calendar integration that links meetings to engagements are undesigned.

## Requirement Trace

| Old requirement | Source | Now at | Status |
|---|---|---|---|
| Five-bucket routing (Advisory as first-tier) | `scout-design.md` §Buckets | §1 / `src/agents/scout/routing.ts` | Carried |
| Three readiness dimensions (POC, clarity, foothold) | `scout-design.md` §Scoring | §1 | Carried |
| Q7-wins rule, Conditional tiebreaker | `scout-build-spec.md` §2 | §1 | Carried |
| Tally intake form | `scout-build-spec.md` §1 | §1 — retargeted to `ScoutIntakeForm.tsx` | Carried, retargeted |
| n8n IF node (tier routing) | `scout-build-spec.md` §3 | §1 — retargeted to `deriveHitlTier()` | Carried, retargeted |
| L4 auto-decline tier | `scout-build-spec.md` §3 | §1 | Dropped — not implemented in `src/agents/scout/routing.ts`; no third queue exists in shipped code |
| Anthropic API extraction call | `scout-build-spec.md` §Anthropic call spec | §2 — retargeted to `api/route-intake.ts` via `generateObject` | Carried, retargeted |
| n8n node sequence | `scout-build-spec.md` | §2 | Carried, retargeted to Vercel Functions |
| Confidence levels table | `scout-build-spec.md` | §1 | Carried |
| Meeting-intelligence schema (`decisions`, `action_items`) | prior n8n meeting-intelligence flow | §2 | Carried |
| 11-type fact taxonomy | prior planning docs (#12–#15) | §2 — documented extension point | Carried as extension point, not baseline — resolves U4 |
| `extracted_facts` / `meetings` row shapes | prior n8n meeting-intelligence flow | §2 Storage | Carried |
| Transcript-not-logged constraint | prior n8n meeting-intelligence flow (implicit in node handling) | §2 | Carried, made explicit |
| Calendar-reminder downstream logic | prior n8n meeting-intelligence flow downstream nodes | §2 Downstream | Carried |
| `compositeSignal()` Not-Ready-unreachable bug | (none — found reading shipped code) | §"The composite rule" | Changed — fixed 2026-08-21 by porting the decisive-POC rule from the prototype's `scout/routing.ts`. The fork had already resolved this with rationale and golden fixtures; the answer was neither option this spec originally posed |

## Open: score definitions vs code (found writing R4 fixtures, 2026-10-06)

- **POC:** this spec defines it as a named contact; the code also gives POC 2 for a concrete
  timeline with no role.
- **Foothold:** this spec defines it as DSSG's existing relationship; the code scores the
  org's current systems (`REAL_SYSTEMS_SIGNAL`).

Fixtures avoid both gaps. Decide which is right, then add the cases.
