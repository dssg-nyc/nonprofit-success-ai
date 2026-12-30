-- 0018_hardening — close the write paths a signed-in caller could reach around the RPCs.
--
--   a. decide_approval()          the only way an approval leaves `pending`; UPDATE on
--                                 approvals is revoked from `authenticated`
--   b. request_ethics_review()    the missing writer of the `assessment` approval the
--                                 scoping guard reads (lifecycle.md §4)
--   c. businesses                 certified / ein / type are staff facts, not the owner's;
--                                 set_business_certification() is the writer of the first
--   d. lesson_progress            writes need an active membership (or staff)
--   e. engagement_events          deleting an engagement no longer deletes its history
--   f. submit_scout_intake()      service_role only: the route files it, a browser cannot
--   g. check_model_budget()       hard per-user cap and a global daily ceiling, both set
--                                 in the database, not by the caller
--
-- Errors follow the earlier RPCs: 42501 not allowed, P0002 not found, 55000 wrong state,
-- 22023 bad argument, 53400 budget spent.

-- ---------------------------------------------------------------------------
-- a. decide_approval(p_approval_id, p_decision, p_notes) -> jsonb
--
-- Until now an admin decided an approval with a direct UPDATE, and the policy checked
-- only who the reviewer was: an approved row could be rejected, a rejected one approved,
-- an expired one revived, and entity_id / hitl_tier / agent rewritten in the same
-- statement. The decision is now one function: pending -> approved | rejected, once, by
-- an admin of the approval's organization, with the linked draft stamped in the same
-- transaction and an audit event beside it.
-- ---------------------------------------------------------------------------

-- The author trigger compared created_by with the caller on every UPDATE, so nobody but
-- the author could stamp an approval on an assessment. It now pins created_by on INSERT
-- and whenever it changes; an UPDATE that leaves it alone passes. No API role holds
-- INSERT or UPDATE on the table, so this only affects SECURITY DEFINER writers.
create or replace function architect_assessments_enforce_author()
returns trigger
language plpgsql
as $$
begin
  if (tg_op = 'INSERT' or new.created_by is distinct from old.created_by)
     and new.created_by is distinct from auth.uid() then
    raise exception 'architect_assessments.created_by must be the acting user'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function architect_assessments_enforce_author() from public, anon, authenticated;

-- The draft content trigger (0004_drafts) compares the whole row as jsonb. A stored
-- generated column is not yet computed on NEW in a BEFORE trigger, so
-- chronicle_drafts.provisional read null against OLD's value and every UPDATE of a story
-- draft raised 23514, including the status stamp below. `provisional` is derived from
-- `readiness`, which is still compared, so leaving it out loses nothing.
create or replace function drafts_enforce_immutable_content()
returns trigger
language plpgsql
as $$
declare
  v_allowed text[] := case tg_table_name
    when 'communications' then array['status', 'sent_at', 'approved_by', 'approved_at']
    else array['status', 'approved_by', 'approved_at', 'provisional']
  end;
begin
  if (to_jsonb(new) - v_allowed) is distinct from (to_jsonb(old) - v_allowed) then
    raise exception '%: content and provenance are immutable; a human edit is a new row with supersedes_id',
      tg_table_name using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function drafts_enforce_immutable_content() from public, anon, authenticated;

create or replace function decide_approval(
  p_approval_id uuid,
  p_decision    text,
  p_notes       text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_approval approvals%rowtype;
  v_notes    text := nullif(btrim(coalesce(p_notes, '')), '');
  v_now      timestamptz := now();
begin
  if v_uid is null then
    raise exception 'decide_approval: no caller' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'decide_approval: decision must be approved or rejected' using errcode = '22023';
  end if;
  if char_length(coalesce(v_notes, '')) > 2000 then
    raise exception 'decide_approval: notes are limited to 2000 characters' using errcode = '22023';
  end if;
  if not is_admin() then
    raise exception 'decide_approval: not an admin' using errcode = '42501';
  end if;

  select * into v_approval from approvals where id = p_approval_id for update;
  -- An approval in another organization is reported as missing, as RLS reports it.
  if not found
     or (v_approval.organization_id is not null
         and not exists (
           select 1 from organization_members
            where organization_id = v_approval.organization_id
              and user_id = v_uid
              and role in ('admin', 'owner'))) then
    raise exception 'decide_approval: approval not found' using errcode = 'P0002';
  end if;
  if v_approval.status <> 'pending' then
    raise exception 'decide_approval: approval is already %', v_approval.status
      using errcode = '55000';
  end if;

  update approvals
     set status = p_decision, reviewer_id = v_uid, reviewed_at = v_now, notes = v_notes
   where id = p_approval_id;

  -- The draft carries the decision too, so a reader of the draft alone sees who approved
  -- it. Only a row still in `draft` moves: a superseded or already-sent one is left as is.
  if v_approval.entity_type = 'communication' and v_approval.draft_id is not null then
    update communications
       set status = p_decision,
           approved_by = case when p_decision = 'approved' then v_uid end,
           approved_at = case when p_decision = 'approved' then v_now end
     where id = v_approval.draft_id and status = 'draft';
  elsif v_approval.entity_type = 'story' and v_approval.draft_id is not null then
    update chronicle_drafts
       set status = p_decision,
           approved_by = case when p_decision = 'approved' then v_uid end,
           approved_at = case when p_decision = 'approved' then v_now end
     where id = v_approval.draft_id and status = 'draft';
  elsif v_approval.entity_type = 'charter' and p_decision = 'approved' then
    update architect_assessments
       set approved_by = v_uid, approved_at = v_now
     where id = coalesce(v_approval.draft_id, v_approval.entity_id);
  end if;

  insert into audit_events (organization_id, actor_id, action, entity_type, entity_id, detail)
  values (
    v_approval.organization_id, v_uid, 'approval.decided', 'approval', p_approval_id,
    jsonb_build_object(
      'decision', p_decision,
      'approval_entity_type', v_approval.entity_type,
      'approval_entity_id', v_approval.entity_id,
      'draft_id', v_approval.draft_id)
  );

  return jsonb_build_object(
    'id', p_approval_id,
    'status', p_decision,
    'created_at', v_approval.created_at,
    'reviewed_at', v_now,
    'notes', v_notes);
end;
$$;

comment on function decide_approval(uuid, text, text) is
  'The only way an approval leaves pending: approved or rejected, once, by an admin of its organization. Stamps the linked draft and writes an audit event.';

revoke all on function decide_approval(uuid, text, text) from public, anon, service_role;
grant execute on function decide_approval(uuid, text, text) to authenticated;

drop policy approvals_update_admin on approvals;
revoke update on approvals from authenticated;

-- ---------------------------------------------------------------------------
-- b. request_ethics_review(p_business_id) -> jsonb
--
-- transition_engagement() lets a business into `scoping` only once an approved
-- `assessment` approval exists for its assessment (0005_lifecycle), and nothing created
-- one: the pgTAP suite inserted it as the superuser. This opens the review; the
-- committee's decision is decide_approval() like every other.
--
-- Idempotent: a pending or approved review for the same assessment is returned as is.
-- A rejected one can be requested again.
-- ---------------------------------------------------------------------------

create or replace function request_ethics_review(p_business_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid        uuid := auth.uid();
  v_biz        businesses%rowtype;
  v_stage      engagement_stage;
  v_assessment uuid;
  v_approval   approvals%rowtype;
  v_id         uuid;
begin
  if v_uid is null then
    raise exception 'request_ethics_review: no caller' using errcode = '42501';
  end if;

  select * into v_biz from businesses where id = p_business_id;
  if not found then
    raise exception 'request_ethics_review: business not found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from organization_members
     where organization_id = v_biz.organization_id
       and user_id = v_uid
       and role in ('admin', 'owner')
  ) then
    raise exception 'request_ethics_review: not an admin of this business''s organization'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ethics_review:' || p_business_id::text, 0));

  select s.stage into v_stage from current_engagement_stage(p_business_id) s;
  if v_stage is distinct from 'data_ethics_committee' then
    raise exception 'request_ethics_review: the business is not at data_ethics_committee'
      using errcode = '55000';
  end if;

  -- The same two places the scoping guard looks, newest first.
  select x.id into v_assessment
    from (
      select aa.id, aa.created_at
        from engagements e
        join architect_assessments aa on aa.id = e.assessment_id
       where e.business_id = p_business_id
      union
      select aa.id, aa.created_at
        from architect_assessments aa
       where v_biz.scout_intake_id is not null
         and aa.scout_intake_id = v_biz.scout_intake_id
    ) x
   order by x.created_at desc
   limit 1;
  if v_assessment is null then
    raise exception 'request_ethics_review: no assessment to review' using errcode = '55000';
  end if;

  select * into v_approval
    from approvals a
   where a.entity_type = 'assessment'
     and a.entity_id = v_assessment
     and a.status in ('pending', 'approved')
   order by a.created_at desc
   limit 1;
  if found then
    return jsonb_build_object(
      'approval_id', v_approval.id, 'assessment_id', v_assessment,
      'status', v_approval.status, 'created', false);
  end if;

  insert into approvals (organization_id, agent, entity_type, entity_id, hitl_tier, status)
  values (v_biz.organization_id, 'system', 'assessment', v_assessment, 'L3', 'pending')
  returning id into v_id;

  insert into audit_events (organization_id, actor_id, action, entity_type, entity_id, detail)
  values (
    v_biz.organization_id, v_uid, 'ethics_review.requested', 'approval', v_id,
    jsonb_build_object('business_id', p_business_id, 'assessment_id', v_assessment)
  );

  return jsonb_build_object(
    'approval_id', v_id, 'assessment_id', v_assessment, 'status', 'pending', 'created', true);
end;
$$;

comment on function request_ethics_review(uuid) is
  'Opens the data-ethics review of a business''s assessment: a pending L3 assessment approval, decided with decide_approval(). The scoping guard reads it.';

revoke all on function request_ethics_review(uuid) from public, anon, service_role;
grant execute on function request_ethics_review(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- c. businesses — certified, ein and type are not the owner's to set
--
-- businesses_update_own let an owner update any column the trigger did not pin, so a
-- partner could mark their own organization certified. The three columns are now locked
-- for the API roles, as scout_intake_id already is, and an owner cannot insert a row
-- that is already certified. Staff certify through set_business_certification(). ein and
-- type have no writer here: the organization's identity is Salesforce's (#28).
-- ---------------------------------------------------------------------------

create or replace function businesses_enforce_immutable()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'businesses.owner_id is immutable' using errcode = 'check_violation';
  end if;
  if new.organization_id is distinct from old.organization_id then
    raise exception 'businesses.organization_id is immutable' using errcode = 'check_violation';
  end if;
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'businesses.id and created_at are immutable' using errcode = 'check_violation';
  end if;
  if new.scout_intake_id is distinct from old.scout_intake_id
     and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'businesses.scout_intake_id is set only by the lifecycle command'
      using errcode = 'check_violation';
  end if;
  if new.salesforce_account_id is distinct from old.salesforce_account_id
     and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'businesses.salesforce_account_id is set only by the lifecycle command'
      using errcode = 'check_violation';
  end if;
  if new.certified is distinct from old.certified
     and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'businesses.certified is set only by set_business_certification()'
      using errcode = 'check_violation';
  end if;
  if (new.ein is distinct from old.ein or new.type is distinct from old.type)
     and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'businesses.ein and type are not editable'
      using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function businesses_enforce_immutable() from public, anon, authenticated;

create or replace function businesses_guard_certified_insert()
returns trigger
language plpgsql
as $$
begin
  if new.certified and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'businesses.certified is set only by set_business_certification()'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger businesses_guard_certified_insert_trg
  before insert on businesses
  for each row execute function businesses_guard_certified_insert();

revoke execute on function businesses_guard_certified_insert() from public, anon, authenticated;

create or replace function set_business_certification(p_business_id uuid, p_certified boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_biz businesses%rowtype;
begin
  if v_uid is null then
    raise exception 'set_business_certification: no caller' using errcode = '42501';
  end if;
  if p_certified is null then
    raise exception 'set_business_certification: certified must be true or false' using errcode = '22023';
  end if;

  select * into v_biz from businesses where id = p_business_id for update;
  if not found then
    raise exception 'set_business_certification: business not found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from organization_members
     where organization_id = v_biz.organization_id
       and user_id = v_uid
       and role in ('admin', 'owner')
  ) then
    raise exception 'set_business_certification: not an admin of this business''s organization'
      using errcode = '42501';
  end if;

  if v_biz.certified is distinct from p_certified then
    update businesses set certified = p_certified where id = p_business_id;
    insert into audit_events (organization_id, actor_id, action, entity_type, entity_id, detail)
    values (v_biz.organization_id, v_uid, 'business.certification_set', 'business', p_business_id,
            jsonb_build_object('certified', p_certified));
  end if;

  return jsonb_build_object('business_id', p_business_id, 'certified', p_certified);
end;
$$;

comment on function set_business_certification(uuid, boolean) is
  'Staff set or clear a business''s certified flag; the owner cannot (businesses_enforce_immutable).';

revoke all on function set_business_certification(uuid, boolean) from public, anon, service_role;
grant execute on function set_business_certification(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- d. lesson_progress — a lesson needs a membership to complete
--
-- Lessons are a paid benefit (0011) but the check lived in the SPA only: any signed-in
-- member could insert progress rows, and those rows feed the /learn/impact numbers. The
-- write policies now ask for what the SPA asks for (useMembership.ts): an active,
-- unexpired membership, or staff. Reading and deleting one's own rows is unchanged, so a
-- lapsed member keeps their history.
-- ---------------------------------------------------------------------------

create or replace function has_learning_access()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
           select 1 from learning_memberships m
            where m.user_id = auth.uid()
              and m.status = 'active'
              and (m.expires_at is null or m.expires_at > now()))
      or exists (select 1 from users u where u.id = auth.uid() and u.role = 'admin');
$$;

comment on function has_learning_access() is
  'True for a caller with an active, unexpired learning membership, or staff. The write check on lesson_progress.';

revoke all on function has_learning_access() from public, anon, service_role;
grant execute on function has_learning_access() to authenticated;

drop policy lesson_progress_insert_own on lesson_progress;
create policy lesson_progress_insert_own on lesson_progress
  for insert to authenticated
  with check (user_id = auth.uid()
              and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
              and has_learning_access());

drop policy lesson_progress_update_own on lesson_progress;
create policy lesson_progress_update_own on lesson_progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and has_learning_access());

-- ---------------------------------------------------------------------------
-- e. engagement_events — history outlives the row it describes
--
-- The FK cascaded, and an owner may delete their own engagement or business
-- (engagements_delete_own, businesses_delete_own): one DELETE erased the transition
-- history, approvals trail included. With RESTRICT an engagement that has events cannot
-- be deleted by anyone but a migration; one with none still can.
-- ---------------------------------------------------------------------------

alter table engagement_events
  drop constraint engagement_events_engagement_id_fkey,
  add constraint engagement_events_engagement_id_fkey
    foreign key (engagement_id) references engagements (id) on delete restrict;

-- ---------------------------------------------------------------------------
-- f. submit_scout_intake() — filed by the route, not by a browser
--
-- The function takes the routing result, the registry record and the Salesforce ids from
-- its payload, and anon and authenticated could call it: anyone with the public anon key
-- could file an intake with a bucket, scores and ids of their choosing, skipping the
-- route's validation, registry lookup and budget. The body is unchanged; only the route's
-- service-role call (api/_intakeWriter.ts) may run it now.
-- ---------------------------------------------------------------------------

revoke all on function submit_scout_intake(jsonb, uuid) from public, anon, authenticated;
grant execute on function submit_scout_intake(jsonb, uuid) to service_role;

comment on function submit_scout_intake(jsonb, uuid) is
  'The only writer of scout_intakes; service_role only (0018), called by POST /api/route-intake after it has validated and routed the submission. Derives review state, provenance and hitl_tier (L2 only from a successful Scout run).';

-- ---------------------------------------------------------------------------
-- g. check_model_budget() — caps the caller cannot raise
--
-- p_limit came from the caller and was accepted up to 1000, so a client calling the RPC
-- itself was bounded only by that; and there was no bound across users, so many sessions
-- each inside their own budget could still spend without limit. Both limits now live in
-- one settings row no API role can read or write: p_limit can lower the per-user limit,
-- never lift it past per_user_hourly_cap, and every counted call also counts against a
-- global daily ceiling. Change a limit with an UPDATE in a migration or the SQL editor.
-- ---------------------------------------------------------------------------

create table model_budget_settings (
  id                  boolean primary key default true check (id),
  per_user_hourly_cap int not null default 100 check (per_user_hourly_cap between 1 and 1000),
  global_daily_cap    int not null default 2000 check (global_daily_cap >= 1)
);

comment on table model_budget_settings is
  'One row: the hard limits check_model_budget() enforces. No API role reads or writes it.';

insert into model_budget_settings default values;

create table model_call_budget_global (
  day   date primary key,
  calls int not null default 0 check (calls >= 0)
);

comment on table model_call_budget_global is
  'Model calls across all users per UTC day, maintained by check_model_budget(). No role reads or writes it directly.';

alter table model_budget_settings    enable row level security;
alter table model_call_budget_global enable row level security;
revoke all on model_budget_settings, model_call_budget_global
  from public, anon, authenticated, service_role;

-- Counts this call against the caller's hour and the deployment's day; raises 53400 when
-- either is spent. Raising aborts both increments, so a refused call counts against
-- neither. The message says which limit it was ('hourly' or 'global daily'): the handler
-- reads it to choose Retry-After.
create or replace function check_model_budget(p_limit int default 20)
returns int
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_settings model_budget_settings%rowtype;
  v_limit    int;
  v_calls    int;
  v_global   int;
begin
  if v_uid is null then
    raise exception 'check_model_budget: no caller' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'check_model_budget: limit must be 1-1000' using errcode = '22023';
  end if;

  select * into strict v_settings from model_budget_settings;
  v_limit := least(p_limit, v_settings.per_user_hourly_cap);

  delete from model_call_budget where window_start < now() - interval '1 day';
  delete from model_call_budget_global where day < (now() at time zone 'utc')::date - 30;

  insert into model_call_budget (user_id, window_start, calls)
  values (v_uid, date_trunc('hour', now()), 1)
  on conflict (user_id, window_start)
    do update set calls = model_call_budget.calls + 1
  returning calls into v_calls;

  if v_calls > v_limit then
    raise exception 'check_model_budget: hourly model-call limit reached' using errcode = '53400';
  end if;

  insert into model_call_budget_global (day, calls)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day)
    do update set calls = model_call_budget_global.calls + 1
  returning calls into v_global;

  if v_global > v_settings.global_daily_cap then
    raise exception 'check_model_budget: global daily model-call limit reached' using errcode = '53400';
  end if;

  return v_limit - v_calls;
end;
$$;

comment on function check_model_budget(int) is
  'Counts one model call for auth.uid() in the current hour and for the deployment in the current UTC day; 53400 once either limit (model_budget_settings) is spent. p_limit can only lower the per-user limit.';

revoke all on function check_model_budget(int) from public, anon, service_role;
grant execute on function check_model_budget(int) to authenticated;
