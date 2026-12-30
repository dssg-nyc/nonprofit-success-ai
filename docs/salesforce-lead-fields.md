# Salesforce Lead fields for the application form

Issue #84, updated for #94. The application form now lives on the **DSSG website** and
submits to Salesforce as a **Web-to-Lead** (#88, #89); the portal's own Apply form is gone.
Each answer is saved to a **Lead**. This page lists the fields, so a Salesforce admin can
create the custom ones and the website form can map to the same API names (#95).
`api/_salesforce.ts` (`leadRecord()`) builds the same record for the portal's server-side
path, which has no caller in the SPA today. Last checked against DSSG's org on 2026-12-12.

## Standard Lead fields (already in the org)

| Form question | Lead field | Notes |
|---|---|---|
| Contact name | `FirstName`, `LastName` | First word is `FirstName`; the rest is `LastName`. One word: `LastName` only |
| Contact email | `Email` | Lower-cased. An open Lead with the same email is updated, not duplicated |
| Your title | `Title` | |
| Organization | `Company` | |
| Organization website | `Website` | `https://` is added if the applicant left it off |
| — | `LeadSource` | Always `Web` |
| — | `Status` | Always `New` |
| Every answer | `Description` | All answers as readable text, so a Lead is complete even before the custom fields exist |

## Custom fields to create (Setup → Object Manager → Lead → Fields)

| Form question | API name | Type | Values |
|---|---|---|---|
| Type of organization | `Organization_Type__c` | Picklist | Borough President Office; NYC Council; NYC Community Board; NYC Go; NYS Assembly; NYS Senate; Community-based Organization; Non-profit Organization; 501c6; 501c3; Private Company; Other |
| Project requirements | `Project_Requirements__c` | Long Text Area (2,000) | |
| Deliverables expected | `Deliverables__c` | Picklist (Multi-Select) | Map; Website Development; Database Management; UX Research and Design; Front End Development; AI Workflow Automation; Statistical Modeling & Analysis; Dashboard; AI Deployment; Data Science & AB testing; Other |
| Expected timeline & delivery dates | `Expected_Timeline__c` | Text Area (500) | |
| References or resources | `References_Resources__c` | Long Text Area (2,000) | |
| Who else is involved | `Project_Stakeholders__c` | Long Text Area (2,000) | |
| Who the work impacts | `Community_Impact__c` | Long Text Area (2,000) | |
| Able to compensate volunteers | `Volunteer_Compensation__c` | Picklist | I would like to make a donation; I have a budget for this project; I can endorse DSSG NYC for their work; I am interested in being a sponsor; Other |
| People served per year (optional) | `People_Served__c` | Text (255) | |
| EIN (optional) | `EIN__c` | Text (20) | Digits only |
| Mission, read from the website | `Mission_Statement__c` | Long Text Area (1,000) | Empty when the website didn't state one |
| Page the mission came from | `Mission_Source_URL__c` | URL | |

Picklist values must match the form word for word (`src/types/scout.ts`, the portal-side copy). Migration
`0012_intake_form` checks the same lists.

## Scout result fields (#95)

Scout's routing is written to the Lead by the portal's daily poll (`GET /api/scout-poll`).
Staff review it on the Lead. These five fields do not exist in the org yet.

| What | API name | Type | Values |
|---|---|---|---|
| Scout's route | `Scout_Route__c` | Picklist | Data Infrastructure; Analytics & Insight; ML / Predictive; Tooling & Automation; Advisory / Strategy; Needs review |
| Confidence | `Scout_Confidence__c` | Picklist | High; Medium; Low; None |
| Review tier | `Scout_Tier__c` | Picklist | L2; L3 |
| When Scout ran | `Scout_Routed_At__c` | Date/Time | Empty means "not routed yet": the poll picks the Lead up |
| Scout's reasons and flags | `Scout_Rationale__c` | Long Text Area (4,000) | Read-only for staff |

- Staff may change `Scout_Route__c` to override Scout. The poll never overwrites a Lead that has `Scout_Routed_At__c`.
- To have Scout route a Lead again, clear `Scout_Routed_At__c`.
- **Approved by staff:** add the Lead Status value `Approved`. The invite flow will act on it. Not built yet.
- **Which Leads are applications:** the poll takes open Leads where `Deliverables__c` is set. The volunteer form must not set that field.
- **A list view for review:** Leads where `Scout_Routed_At__c` is set and Status is `New`.
- The poll reads `Company`, `Title`, `EIN__c` and the answer fields. It never reads the name, email or phone.

## Integration user

The portal signs in with the OAuth client-credentials flow.

1. Create a connected app with "Enable Client Credentials Flow" on, and set its Run As user to the integration user.
2. Give that user a permission set with read and edit on Lead and on the fields on this page. Nothing else.
3. Put three values in Vercel's server env (never `VITE_`): `SALESFORCE_LOGIN_URL` (the org's My Domain URL), `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET`.
4. `CRON_SECRET` must also be set, or the poll answers 503.

## Still to build

- The connected app, the integration user and the fields on this page, in the sandbox. The poll has only been tested against a mocked Salesforce.
- The invite flow: on an approved Lead, email the applicant, link the account, convert the Lead.
- `leadRecord()` and the two upsert functions in `api/_salesforce.ts` still write only to the local stand-in. They belong to the old intake route, which has no caller and is removed with the invite flow.
