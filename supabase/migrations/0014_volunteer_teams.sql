-- 0014_volunteer_teams — a volunteer can bring friends onto their team (#108).
--
-- A team is an invite code and up to five members. Holding the code is the permission to
-- join: it is a random uuid that only members can read. No names or emails are stored or
-- returned (#28); the portal shows a head count.
--
-- Neither table has a policy or a grant. The three functions below are the only way in, so
-- the five-person cap and the one-team-per-volunteer rule cannot be skipped.

create table volunteer_teams (
  id          uuid primary key default gen_random_uuid(),
  invite_code uuid not null unique default gen_random_uuid(),
  created_at  timestamptz not null default now()
);

create table volunteer_team_members (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  team_id   uuid not null references volunteer_teams (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create index volunteer_team_members_team_idx on volunteer_team_members (team_id);

alter table volunteer_teams enable row level security;
alter table volunteer_teams force row level security;
alter table volunteer_team_members enable row level security;
alter table volunteer_team_members force row level security;

revoke all on volunteer_teams from anon, authenticated;
revoke all on volunteer_team_members from anon, authenticated;

-- The caller's team as {"invite_code", "members"}, or null when they have none.
create function my_volunteer_team() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
           'invite_code', t.invite_code,
           'members', (select count(*) from public.volunteer_team_members x where x.team_id = t.id))
    from public.volunteer_team_members m
    join public.volunteer_teams t on t.id = m.team_id
   where m.user_id = auth.uid();
$$;

create function create_volunteer_team() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_team uuid;
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'sign_in_required' using errcode = 'insufficient_privilege';
  end if;
  -- Serialise this caller's team changes, so a double click cannot make two teams.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if not exists (select 1 from public.volunteer_team_members where user_id = v_uid) then
    insert into public.volunteer_teams default values returning id into v_team;
    insert into public.volunteer_team_members (user_id, team_id) values (v_uid, v_team);
  end if;
  return public.my_volunteer_team();
end;
$$;

create function join_volunteer_team(p_invite_code uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_team    uuid;
  v_current uuid;
begin
  if v_uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'sign_in_required' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  -- The row lock makes joins to one team queue up, so two friends cannot both take seat five.
  select id into v_team from public.volunteer_teams where invite_code = p_invite_code for update;
  if v_team is null then
    raise exception 'invite_not_found';
  end if;

  select team_id into v_current from public.volunteer_team_members where user_id = v_uid;
  if v_current = v_team then
    return public.my_volunteer_team();
  end if;
  if (select count(*) from public.volunteer_team_members where team_id = v_team) >= 5 then
    raise exception 'team_full';
  end if;
  if v_current is not null then
    -- Someone alone on their own team may move to a friend's. A team with others stays.
    perform 1 from public.volunteer_teams where id = v_current for update;
    if (select count(*) from public.volunteer_team_members where team_id = v_current) > 1 then
      raise exception 'already_on_team';
    end if;
    delete from public.volunteer_teams where id = v_current;
  end if;

  insert into public.volunteer_team_members (user_id, team_id) values (v_uid, v_team);
  return public.my_volunteer_team();
end;
$$;

revoke all on function my_volunteer_team() from public, anon;
revoke all on function create_volunteer_team() from public, anon;
revoke all on function join_volunteer_team(uuid) from public, anon;
grant execute on function my_volunteer_team() to authenticated;
grant execute on function create_volunteer_team() to authenticated;
grant execute on function join_volunteer_team(uuid) to authenticated;
