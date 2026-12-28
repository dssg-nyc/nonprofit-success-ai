-- 0016_volunteer_missions — a team's nonprofit and objective, the server's 48-hour clock,
-- and who may read the certificate signature (#108).
--
-- Staff assign the mission, so a volunteer cannot write their own nonprofit onto a signed
-- certificate. The clock is now() in the database; a browser cannot move it. No names or
-- emails are stored (#28).

create table volunteer_missions (
  team_id     uuid primary key references volunteer_teams (id) on delete cascade,
  nonprofit   text not null check (char_length(btrim(nonprofit)) between 1 and 80),
  objective   text not null check (char_length(btrim(objective)) between 1 and 280),
  -- A few words staff write from the grant application's project requirements, printed on
  -- the certificate. Null leaves that sentence off.
  effort      text check (char_length(btrim(effort)) between 3 and 80),
  started_at  timestamptz,
  created_at  timestamptz not null default now()
);

alter table volunteer_missions enable row level security;
alter table volunteer_missions force row level security;
revoke all on volunteer_missions from anon, authenticated;

-- The caller's mission, or null. certificate_id appears only once the 48 hours are over, and
-- only for someone who was on the team before they ended.
create function my_volunteer_mission() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
           'nonprofit', v.nonprofit,
           'objective', v.objective,
           'effort', v.effort,
           'started_at', v.started_at,
           'server_now', now(),
           'certificate_id',
             case when v.started_at + interval '48 hours' <= now()
                   and m.joined_at < v.started_at + interval '48 hours'
                  then upper(substr(md5(v.team_id::text || m.user_id::text), 1, 12))
             end)
    from public.volunteer_team_members m
    join public.volunteer_missions v on v.team_id = m.team_id
   where m.user_id = auth.uid();
$$;

create function start_volunteer_mission() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  -- Only the first accept sets the clock.
  update public.volunteer_missions v
     set started_at = now()
    from public.volunteer_team_members m
   where m.user_id = auth.uid() and v.team_id = m.team_id and v.started_at is null;
  return public.my_volunteer_mission();
end;
$$;

-- Staff name the team by its invite code. A mission that has started cannot be rewritten.
create function assign_volunteer_mission(p_invite_code uuid, p_nonprofit text, p_objective text, p_effort text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_team uuid;
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'staff_only' using errcode = 'insufficient_privilege';
  end if;
  select id into v_team from public.volunteer_teams where invite_code = p_invite_code;
  if v_team is null then
    raise exception 'invite_not_found';
  end if;
  insert into public.volunteer_missions (team_id, nonprofit, objective, effort)
  values (v_team, btrim(p_nonprofit), btrim(p_objective), nullif(btrim(p_effort), ''))
  on conflict (team_id) do update
     set nonprofit = excluded.nonprofit, objective = excluded.objective, effort = excluded.effort
   where public.volunteer_missions.started_at is null;
end;
$$;

revoke all on function my_volunteer_mission() from public, anon;
revoke all on function start_volunteer_mission() from public, anon;
revoke all on function assign_volunteer_mission(uuid, text, text, text) from public, anon;
grant execute on function my_volunteer_mission() to authenticated;
grant execute on function start_volunteer_mission() to authenticated;
grant execute on function assign_volunteer_mission(uuid, text, text, text) to authenticated;

-- The signature lives in a private bucket. Read: staff, or a volunteer whose mission is
-- complete. No write policy: it is uploaded once from the Supabase dashboard.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('certificate-assets', 'certificate-assets', false)
    on conflict (id) do update set public = false;
    execute $policy$
      create policy certificate_assets_read on storage.objects for select to authenticated
      using (
        bucket_id = 'certificate-assets'
        and (
          exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin')
          or (public.my_volunteer_mission() ->> 'certificate_id') is not null
        )
      )
    $policy$;
  end if;
end;
$$;
