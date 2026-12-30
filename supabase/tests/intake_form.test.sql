-- 0012_intake_form (#84): the Apply form's answers on scout_intakes, the website-mission
-- provenance, and the Salesforce stand-in's Lead (supabase/migrations/reference/salesforce/).

\ir _shared/fixtures.psql

select plan(16);

-- The new form's payload: the old fixture plus the Apply form's keys.
create or replace function tests.form_payload(extra jsonb default '{}') returns jsonb
language sql immutable as $$
  select tests.intake_payload() || '{
    "salesforce_lead_id": "00QDS0000000002AAA",
    "website": "https://payload.example.org",
    "org_type": "501c3",
    "deliverables": ["Dashboard", "Database Management"],
    "resources": "Sheets",
    "stakeholders": "Our ED and data lead.",
    "impact": "Families in the Bronx.",
    "compensation": "I have a budget for this project",
    "mission": "We feed families in the Bronx.",
    "mission_source": "website",
    "mission_source_url": "https://payload.example.org/about",
    "website_lookup": "found"
  }'::jsonb || extra
$$;

-- ---------------------------------------------------------------------------
-- submit_scout_intake() files the new answers
-- ---------------------------------------------------------------------------
-- 0018_hardening: submit_scout_intake() is service_role only, so the route's identity files it.
select tests.as_service();

create temp table filed on commit drop as
  select (submit_scout_intake(tests.form_payload()) ->> 'intake_id')::uuid as id;
create temp table filed_old on commit drop as
  select (submit_scout_intake(tests.intake_payload()) ->> 'intake_id')::uuid as id;
create temp table filed_none on commit drop as
  select (submit_scout_intake(tests.form_payload(
    '{"mission": "", "mission_source": "none", "mission_source_url": null, "website_lookup": "unavailable"}')) ->> 'intake_id')::uuid as id;
grant select on filed, filed_old, filed_none to authenticated;

select ok((select id from filed) is not null, 'the route (service_role) files an Apply-form intake');

reset role;

select results_eq(
  $$ select salesforce_lead_id::text, website, org_type, deliverables, resources, stakeholders, impact, compensation
       from scout_intakes where id = (select id from filed) $$,
  $$ values ('00QDS0000000002AAA'::text, 'https://payload.example.org'::text, '501c3'::text,
             array['Dashboard', 'Database Management']::text[], 'Sheets'::text, 'Our ED and data lead.'::text,
             'Families in the Bronx.'::text, 'I have a budget for this project'::text) $$,
  'every Apply-form answer and the Lead id are filed'
);

select results_eq(
  $$ select mission, mission_source, mission_source_url, website_lookup from scout_intakes where id = (select id from filed) $$,
  $$ values ('We feed families in the Bronx.'::text, 'website'::text, 'https://payload.example.org/about'::text, 'found'::text) $$,
  'the website mission is filed with its source page'
);

select results_eq(
  $$ select mission_source, website_lookup, deliverables, salesforce_lead_id::text from scout_intakes where id = (select id from filed_old) $$,
  $$ values ('applicant'::text, 'skipped'::text, '{}'::text[], null::text) $$,
  'an old-form payload still files, as the applicant''s own mission'
);

select results_eq(
  $$ select mission, mission_source from scout_intakes where id = (select id from filed_none) $$,
  $$ values (''::text, 'none'::text) $$,
  'nothing read from the website files an empty mission, source none'
);

-- ---------------------------------------------------------------------------
-- The column checks refuse what the form cannot send
-- ---------------------------------------------------------------------------
select tests.as_service();

select throws_ok($$ select submit_scout_intake(tests.form_payload('{"org_type": "Club"}')) $$,
  '23514', null, 'an org type outside the form''s list is refused');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"deliverables": ["Chatbot"]}')) $$,
  '23514', null, 'a deliverable outside the form''s list is refused');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"compensation": "Maybe"}')) $$,
  '23514', null, 'a compensation answer outside the form''s list is refused');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"website": "javascript:alert(1)"}')) $$,
  '23514', null, 'a website that is not http(s) is refused');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"salesforce_lead_id": "003DS0000000002AAA"}')) $$,
  '23514', null, 'a Lead id must carry the Lead prefix 00Q');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"mission_source_url": null}')) $$,
  '23514', null, 'website text always says which page it came from');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"website_lookup": "not_found"}')) $$,
  '23514', null, 'website text only with a successful read');
select throws_ok($$ select submit_scout_intake(tests.form_payload('{"mission_source": "none"}')) $$,
  '23514', null, 'source none carries no mission text');

-- ---------------------------------------------------------------------------
-- salesforce.upsert_lead — the stand-in Lead (#84)
-- ---------------------------------------------------------------------------
select tests.login_anonymous(:anon_user_id);

create temp table lead_first on commit drop as
  select salesforce.upsert_lead('{"FirstName": "Ana", "LastName": "Ruiz", "Company": "Pgtap Lead Org",
    "Email": "Ana.Lead@Example.org", "Title": "ED", "Deliverables__c": "Map;Dashboard",
    "Community_Impact__c": "Queens", "Description": "All answers"}'::jsonb) as r;
grant select on lead_first to authenticated;

select matches((select r ->> 'lead_id' from lead_first), '^00Q[a-zA-Z0-9]{15}$',
  'the anonymous intake session gets a Lead id (00Q) back');

select is(
  salesforce.upsert_lead('{"LastName": "Ruiz", "Company": "Pgtap Lead Org", "Email": "ana.lead@example.org",
    "Community_Impact__c": "Queens and Brooklyn"}'::jsonb) ->> 'lead_id',
  (select r ->> 'lead_id' from lead_first),
  'a resubmission with the same email updates the same open Lead'
);

select throws_ok($$ select salesforce.upsert_lead('{"LastName": "Ruiz", "Company": "X", "Email": " "}'::jsonb) $$,
  '22023', null, 'a Lead needs LastName, Company and Email');

select * from finish();
rollback;
