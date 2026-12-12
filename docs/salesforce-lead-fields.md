# Salesforce Lead fields for the Apply form

Issue #84. The portal's Apply form saves every answer to a **Lead** in Salesforce
(`api/_salesforce.ts`, `leadRecord()`). This page lists the fields it sends, so a
Salesforce admin can create the custom ones. Last checked against DSSG's org on 2026-12-12.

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

Picklist values must match the form word for word (`src/types/scout.ts`). Migration
`0012_intake_form` checks the same lists.

## Still to build

The portal does not yet reach the real org. Until the REST integration (#52) lands, the
Lead is written to the local stand-in (`supabase/migrations/reference/salesforce/schema.sql`),
and on the hosted project the Apply form answers `502 salesforce_unavailable`. When the
adapter switches to the REST API, it sends `leadRecord()` as it is. Two things are needed first:

- A connected app and an integration user, with credentials kept in server-only env.
- The custom fields above. Until they exist, the adapter should send only the standard
  fields. `Description` already holds every answer.
