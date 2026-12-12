-- 0012_intake_form — the Apply form asks DSSG's Google Form questions (#84).
--
-- The form "Request for Pro Bono Service & Registration" replaces the old intake
-- questions. What changes on scout_intakes:
--
--   * New answer columns: website, org_type, deliverables, resources, stakeholders,
--     impact, compensation. The project requirements are filed in problem_description
--     and the timeline in timeline, as before. The contact's name, email and title are
--     not columns (#28): they go to Salesforce.
--   * salesforce_lead_id: the applicant's Lead (00Q…), which holds every answer
--     (api/_salesforce.ts upsertLead). Null on rows filed before this migration.
--   * mission is no longer asked. /api/route-intake reads it from the applicant's
--     website (api/_website.ts): mission_source says where the text came from
--     ('applicant' for older rows, 'website' when read, 'none' when nothing was found,
--     with mission = ''), mission_source_url the page, website_lookup how the read went.
--     Website text is a third party's words: shown to reviewers, never sent to a model.
--   * The old-only answers (scale, current_systems, referral_source) stay NOT NULL and
--     are filed as '' or the optional answer; primary_need is derived from the chosen
--     deliverables (src/agents/scout/intakeForm.ts).
--
-- The fixed lists match src/types/scout.ts ORG_TYPE_OPTIONS / DELIVERABLE_OPTIONS /
-- COMPENSATION_OPTIONS word for word. submit_scout_intake() is replaced to file the new
-- keys; its signature, grants and every derivation rule are unchanged.
--
-- Reversible: drop the eleven columns and re-run 0007's submit_scout_intake().

alter table scout_intakes
  add column salesforce_lead_id salesforce_id
    constraint scout_intakes_salesforce_lead_id_check
    check (salesforce_lead_id is null or left(salesforce_lead_id, 3) = '00Q'),
  add column website text
    constraint scout_intakes_website_check
    check (website is null or (char_length(website) <= 2048 and website ~* '^https?://')),
  add column org_type text
    constraint scout_intakes_org_type_check
    check (org_type is null or org_type in ('Borough President Office','NYC Council','NYC Community Board','NYC Go','NYS Assembly','NYS Senate','Community-based Organization','Non-profit Organization','501c6','501c3','Private Company','Other')),
  add column deliverables text[] not null default '{}'
    constraint scout_intakes_deliverables_check
    check (deliverables <@ array['Map','Website Development','Database Management','UX Research and Design','Front End Development','AI Workflow Automation','Statistical Modeling & Analysis','Dashboard','AI Deployment','Data Science & AB testing','Other']::text[]),
  add column resources text not null default ''
    constraint scout_intakes_resources_check check (char_length(resources) <= 2000),
  add column stakeholders text not null default ''
    constraint scout_intakes_stakeholders_check check (char_length(stakeholders) <= 2000),
  add column impact text not null default ''
    constraint scout_intakes_impact_check check (char_length(impact) <= 2000),
  add column compensation text
    constraint scout_intakes_compensation_check
    check (compensation is null or compensation in ('I would like to make a donation','I have a budget for this project','I can endorse DSSG NYC for their work','I am interested in being a sponsor','Other')),
  add column mission_source text not null default 'applicant'
    constraint scout_intakes_mission_source_check
    check (mission_source in ('applicant', 'website', 'none')),
  add column mission_source_url text
    constraint scout_intakes_mission_source_url_check
    check (mission_source_url is null or char_length(mission_source_url) <= 2048),
  add column website_lookup text not null default 'skipped'
    constraint scout_intakes_website_lookup_check
    check (website_lookup in ('found', 'not_found', 'unavailable', 'blocked', 'skipped'));

-- Website text arrives only with a successful read, and says which page it came from.
alter table scout_intakes
  add constraint scout_intakes_mission_from_website check (
    (mission_source = 'website') = (website_lookup = 'found')
    and (mission_source <> 'website' or (mission_source_url is not null and mission <> ''))
    and (mission_source <> 'none' or mission = '')
  );

comment on column scout_intakes.salesforce_lead_id is
  'The applicant''s Salesforce Lead (#84), holding every Apply-form answer. Null before 0012.';
comment on column scout_intakes.mission_source is
  'Where mission came from: applicant (asked, before 0012), website (read by api/_website.ts), none (nothing found; mission is empty).';
comment on column scout_intakes.website_lookup is
  'How the server read the applicant''s website for their mission (#84).';

-- ---------------------------------------------------------------------------
-- submit_scout_intake(p_intake jsonb, p_agent_run_id uuid), now filing the Apply form's
-- answers too. p_intake additionally takes: salesforce_lead_id, website, org_type,
-- deliverables (array), resources, stakeholders, impact, compensation, mission_source,
-- mission_source_url, website_lookup. Everything else is 0007's, unchanged.
-- ---------------------------------------------------------------------------

create or replace function submit_scout_intake(
  p_intake jsonb,
  p_agent_run_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_run        agent_runs%rowtype;
  v_source     provenance_source := 'derived';
  v_tier       scout_hitl_tier := 'L3';
  v_confidence scout_confidence;
  v_signal     scout_composite_signal;
  v_flags      text[];
  v_registry   jsonb;
  v_lookup     text;
  v_deliv      text[];
  v_id         uuid := gen_random_uuid();
begin
  if p_intake is null or jsonb_typeof(p_intake) <> 'object' then
    raise exception 'submit_scout_intake: intake must be a JSON object' using errcode = '22023';
  end if;

  v_confidence := nullif(p_intake ->> 'confidence', '')::scout_confidence;
  v_signal     := (p_intake ->> 'composite_signal')::scout_composite_signal;
  v_flags      := coalesce(
    (select array_agg(value) from jsonb_array_elements_text(
       case when jsonb_typeof(p_intake -> 'flags') = 'array' then p_intake -> 'flags' else '[]'::jsonb end)),
    '{}'::text[]);
  -- The registry record and lookup status, as the route filed them. A JSON
  -- `null` record is no record; the table checks the pair is consistent.
  v_registry := case when jsonb_typeof(p_intake -> 'registry') = 'object' then p_intake -> 'registry' end;
  v_lookup   := coalesce(nullif(p_intake ->> 'registry_lookup', ''), 'skipped');
  v_deliv    := coalesce(
    (select array_agg(value) from jsonb_array_elements_text(
       case when jsonb_typeof(p_intake -> 'deliverables') = 'array' then p_intake -> 'deliverables' else '[]'::jsonb end)),
    '{}'::text[]);

  -- Provenance and tier come from the run, never from the payload. A run must be a
  -- successful Scout run not already behind another intake; the tier it recorded is
  -- honoured only while the result it is filed with still meets the L2 contract
  -- (High + Ready) — so neither half can be swapped after the fact.
  if p_agent_run_id is not null then
    select * into v_run from agent_runs where id = p_agent_run_id and agent = 'scout';
    if not found then
      raise exception 'submit_scout_intake: % is not a Scout agent run', p_agent_run_id
        using errcode = '22023';
    end if;
    if v_run.status <> 'success' then
      raise exception 'submit_scout_intake: run % did not succeed', p_agent_run_id
        using errcode = '22023';
    end if;
    if exists (select 1 from scout_intakes where routing_run_id = p_agent_run_id) then
      raise exception 'submit_scout_intake: run % already routed another intake', p_agent_run_id
        using errcode = '22023';
    end if;
    v_source := 'ai';
    if v_run.hitl_tier = 'L2' and v_confidence = 'High' and v_signal = 'Ready' then
      v_tier := 'L2';
    end if;
  end if;

  insert into scout_intakes (
    id, org_name, salesforce_account_id, salesforce_contact_id, mission, scale, primary_need,
    primary_need_other, problem_description, current_systems, timeline, referral_source,
    bucket, confidence, rationale, poc_score, clarity_score, foothold_score,
    composite_signal, flags, hitl_tier,
    routing_source, routing_run_id, routing_model, routing_prompt_version,
    registry, registry_lookup,
    salesforce_lead_id, website, org_type, deliverables, resources, stakeholders, impact,
    compensation, mission_source, mission_source_url, website_lookup
  ) values (
    v_id,
    p_intake ->> 'org_name',
    p_intake ->> 'salesforce_account_id',
    p_intake ->> 'salesforce_contact_id',
    p_intake ->> 'mission',
    p_intake ->> 'scale',
    (p_intake ->> 'primary_need')::primary_need,
    nullif(p_intake ->> 'primary_need_other', ''),
    p_intake ->> 'problem_description',
    p_intake ->> 'current_systems',
    p_intake ->> 'timeline',
    coalesce(p_intake ->> 'referral_source', ''),
    nullif(p_intake ->> 'bucket', '')::scout_bucket,
    v_confidence,
    p_intake ->> 'rationale',
    (p_intake ->> 'poc_score')::smallint,
    (p_intake ->> 'clarity_score')::smallint,
    (p_intake ->> 'foothold_score')::smallint,
    v_signal,
    v_flags,
    v_tier,
    v_source,
    case when v_source = 'ai' then p_agent_run_id end,
    case when v_source = 'ai' then v_run.model end,
    case when v_source = 'ai' then v_run.prompt_version end,
    v_registry,
    v_lookup,
    nullif(p_intake ->> 'salesforce_lead_id', ''),
    nullif(p_intake ->> 'website', ''),
    nullif(p_intake ->> 'org_type', ''),
    v_deliv,
    coalesce(p_intake ->> 'resources', ''),
    coalesce(p_intake ->> 'stakeholders', ''),
    coalesce(p_intake ->> 'impact', ''),
    nullif(p_intake ->> 'compensation', ''),
    coalesce(nullif(p_intake ->> 'mission_source', ''), 'applicant'),
    nullif(p_intake ->> 'mission_source_url', ''),
    coalesce(nullif(p_intake ->> 'website_lookup', ''), 'skipped')
  );

  return jsonb_build_object('intake_id', v_id, 'hitl_tier', v_tier, 'routing_source', v_source);
end;
$$;

comment on function submit_scout_intake(jsonb, uuid) is
  'The only writer of scout_intakes. Derives review state, provenance and hitl_tier (L2 only from a successful Scout run); the caller supplies form fields, the applicant''s Salesforce ids, the routing result and the registry lookup.';

revoke all on function submit_scout_intake(jsonb, uuid) from public, service_role;
grant execute on function submit_scout_intake(jsonb, uuid) to anon, authenticated;
