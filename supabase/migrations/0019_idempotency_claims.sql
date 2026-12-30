-- 0019_idempotency_claims — one request per idempotency key at a time.
--
-- The draft RPCs (0004_drafts) already refuse a second write under one key, but the routes
-- call the model BEFORE the RPC: two concurrent requests on one key both paid for a model
-- call, and the loser's response described a draft that was never saved. A route now
-- claims its key first (section 1). The winner drafts and saves; a loser waits for the
-- winner's row and replays it (`api/_idempotency.ts`).
--
-- Section 2 gives the public intake the same property. `submit_scout_intake()` (service
-- role only since 0018) had no key at all, so a retried form post filed a second intake.
--
-- Error contract
--   claim_idempotency_key / release_idempotency_key
--     42501  no caller                              22023  key not 8-200 characters
--   submit_scout_intake_keyed
--     22023  key not 8-200 characters; otherwise submit_scout_intake()'s own codes
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Claims
-- ---------------------------------------------------------------------------

create table idempotency_claims (
  key        text primary key check (char_length(key) between 8 and 200),
  claimed_by uuid not null,
  claimed_at timestamptz not null default now()
);

comment on table idempotency_claims is
  'A request in flight under an idempotency key. Written only by claim_idempotency_key() / release_idempotency_key(); a claim older than 60 seconds is abandoned (the routes'' maxDuration is 30) and can be taken over. No role reads or writes it directly.';

alter table idempotency_claims enable row level security;
revoke all on idempotency_claims from public, anon, authenticated, service_role;

-- True when the caller now holds the key, false when another request does. A claim is
-- held until released or 60 seconds old. Keys are client-generated UUIDs, so one caller
-- claiming another's key is a collision, not an attack: the only effect is a wait.
create or replace function claim_idempotency_key(p_key text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_n   int;
begin
  if v_uid is null then
    raise exception 'claim_idempotency_key: no caller' using errcode = '42501';
  end if;
  if p_key is null or char_length(p_key) not between 8 and 200 then
    raise exception 'claim_idempotency_key: key must be 8-200 characters' using errcode = '22023';
  end if;

  delete from idempotency_claims where claimed_at < clock_timestamp() - interval '60 seconds';

  insert into idempotency_claims (key, claimed_by, claimed_at)
  values (p_key, v_uid, clock_timestamp())
  on conflict (key) do nothing;
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;

comment on function claim_idempotency_key(text) is
  'Claims an idempotency key for the request in flight: true when the caller holds it, false when another request does. Claims lapse after 60 seconds.';

revoke all on function claim_idempotency_key(text) from public, anon, service_role;
grant execute on function claim_idempotency_key(text) to authenticated;

-- Gives the key back, so a request that failed before saving does not make a retry wait
-- out the 60 seconds. Only the holder can release; anything else is a no-op.
create or replace function release_idempotency_key(p_key text)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'release_idempotency_key: no caller' using errcode = '42501';
  end if;
  if p_key is null or char_length(p_key) not between 8 and 200 then
    raise exception 'release_idempotency_key: key must be 8-200 characters' using errcode = '22023';
  end if;
  delete from idempotency_claims where key = p_key and claimed_by = v_uid;
end;
$$;

comment on function release_idempotency_key(text) is
  'Releases an idempotency key the caller holds. A key held by someone else, or by no one, is left alone.';

revoke all on function release_idempotency_key(text) from public, anon, service_role;
grant execute on function release_idempotency_key(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. The public intake, keyed
-- ---------------------------------------------------------------------------

alter table scout_intakes
  add column idempotency_key text
    check (idempotency_key is null or char_length(idempotency_key) between 8 and 200);

create unique index scout_intakes_idempotency_key_key
  on scout_intakes (idempotency_key) where idempotency_key is not null;

comment on column scout_intakes.idempotency_key is
  'Client-generated per form submit. A retried submit returns the intake already filed (submit_scout_intake_keyed).';

-- What `/api/route-intake` answers with, read back from the row filed under a key. Null
-- when the key is new. Checked by the route before any Salesforce or model call.
create or replace function scout_intake_by_key(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'intake_id', id, 'hitl_tier', hitl_tier, 'routing_source', routing_source,
    'bucket', bucket, 'confidence', confidence, 'rationale', rationale,
    'poc_score', poc_score, 'clarity_score', clarity_score, 'foothold_score', foothold_score,
    'composite_signal', composite_signal, 'flags', to_jsonb(flags),
    'registry', registry, 'registry_lookup', registry_lookup, 'website_lookup', website_lookup)
  from scout_intakes
  where idempotency_key = p_key;
$$;

comment on function scout_intake_by_key(text) is
  'The filed routing result for an intake idempotency key, or null. Service role only: the route replays a retried submit from it.';

revoke all on function scout_intake_by_key(text) from public, anon, authenticated;
grant execute on function scout_intake_by_key(text) to service_role;

-- submit_scout_intake() under a key. A key already filed returns that intake and writes
-- nothing; `replayed` says which happened. Two concurrent calls on one key: the unique
-- index refuses the second, and it returns the first's row.
create or replace function submit_scout_intake_keyed(
  p_intake jsonb,
  p_agent_run_id uuid,
  p_idempotency_key text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_row    scout_intakes%rowtype;
  v_result jsonb;
begin
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 200 then
    raise exception 'submit_scout_intake_keyed: idempotency key must be 8-200 characters'
      using errcode = '22023';
  end if;

  select * into v_row from scout_intakes where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('intake_id', v_row.id, 'hitl_tier', v_row.hitl_tier,
                              'routing_source', v_row.routing_source, 'replayed', true);
  end if;

  begin
    v_result := submit_scout_intake(p_intake, p_agent_run_id);
    update scout_intakes set idempotency_key = p_idempotency_key
     where id = (v_result ->> 'intake_id')::uuid;
  exception when unique_violation then
    select * into v_row from scout_intakes where idempotency_key = p_idempotency_key;
    if not found then
      raise;
    end if;
    return jsonb_build_object('intake_id', v_row.id, 'hitl_tier', v_row.hitl_tier,
                              'routing_source', v_row.routing_source, 'replayed', true);
  end;

  return v_result || jsonb_build_object('replayed', false);
end;
$$;

comment on function submit_scout_intake_keyed(jsonb, uuid, text) is
  'submit_scout_intake() under an idempotency key: a key already filed returns that intake (replayed: true) and writes nothing. Service role only, called by api/_intakeWriter.ts.';

revoke all on function submit_scout_intake_keyed(jsonb, uuid, text) from public, anon, authenticated;
grant execute on function submit_scout_intake_keyed(jsonb, uuid, text) to service_role;
