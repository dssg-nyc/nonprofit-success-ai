-- 0022_training_squad_times (#132): suggest when a squad should meet.
-- Read only. A Fellow gets counts for their own squad, never anyone's individual free times.
-- A meeting runs 60 minutes in lesson 1 and 90 after that, Monday to Saturday in each person's
-- own time zone, inside the windows they marked (9 to 12, 12 to 5, 5 to 9).

create function training_squad_times(p_week int, p_monday date) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  s      public.training_squads := public.training_my_squad();
  fellow public.training_enrollments;
  len    interval;
  result jsonb;
begin
  if p_week is null or p_week < 1 or p_week > 4 or p_monday is null or extract(isodow from p_monday) <> 1 then
    raise exception 'invalid_week';
  end if;
  len := case when p_week = 1 then interval '60 minutes' else interval '90 minutes' end;
  select * into fellow from public.training_enrollments where id = s.fellow_id;

  with people as (
    select e.id, e.id = s.fellow_id as leads, e.time_zone, e.windows
      from public.training_enrollments e
     where (e.id = s.fellow_id or e.id in (select enrollment_id from public.training_squad_members where squad_id = s.id))
       and e.status <> 'removed'
  ),
  starts as (
    -- A day either side of the week, so zones far from UTC are covered.
    select t from generate_series(
      (p_monday - 1)::timestamp at time zone 'UTC', (p_monday + 7)::timestamp at time zone 'UTC', interval '30 minutes') t
     where t > now()
  ),
  free as (
    select c.t, p.id, p.leads
      from starts c
      join people p on p.time_zone is not null and cardinality(p.windows) > 0
     where (c.t at time zone p.time_zone)::date between p_monday and p_monday + 5
       -- Every quarter hour of the meeting falls in a window they marked.
       and not exists (
         select 1
           from generate_series(c.t, c.t + len - interval '15 minutes', interval '15 minutes') q
          cross join lateral (select q at time zone p.time_zone as at_home) h
          where not coalesce(
            (array['mon','tue','wed','thu','fri','sat','sun'])[extract(isodow from h.at_home)::int] || '-' ||
            case when h.at_home::time >= '09:00' and h.at_home::time < '12:00' then 'am'
                 when h.at_home::time >= '12:00' and h.at_home::time < '17:00' then 'pm'
                 when h.at_home::time >= '17:00' and h.at_home::time < '21:00' then 'eve' end = any (p.windows), false))
  ),
  scored as (
    select f.t, count(*) filter (where not f.leads) as fit
      from free f
     group by f.t
    having bool_or(f.leads) and count(*) filter (where not f.leads) > 0
  ),
  -- One suggestion a day, best first. Among equals, the hour closest to 6 PM where the Fellow is.
  daily as (
    select distinct on ((t at time zone fellow.time_zone)::date) t, fit,
           abs(extract(epoch from (t at time zone fellow.time_zone)::time - time '18:00')) as off_peak
      from scored
     order by (t at time zone fellow.time_zone)::date, fit desc, off_peak, t
  ),
  best as (select t, fit, off_peak from daily order by fit desc, off_peak, t limit 3)
  select jsonb_build_object(
    'people', (select count(*) from people where not leads),
    'marked', (select count(*) from people where not leads and time_zone is not null and cardinality(windows) > 0),
    'fellow_marked', coalesce(fellow.time_zone is not null and cardinality(fellow.windows) > 0, false),
    'times', coalesce((select jsonb_agg(jsonb_build_object('starts_at', t, 'fit', fit) order by fit desc, off_peak, t) from best), '[]'::jsonb))
    into result;
  return result;
end;
$$;

revoke all on function training_squad_times(int, date) from public, anon, authenticated;
grant execute on function training_squad_times(int, date) to authenticated;
