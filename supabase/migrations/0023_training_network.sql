-- The network panel's real numbers (#124). For the caller's cohort only: how many active Fellows
-- and Associates are in each region, and the caller's own region. No names, no ids, no emails:
-- people in the cohort see counts by region, and names only inside their own squad (the squad
-- view reads training_my_squad). Read-only; a caller with no active enrollment is refused.
create function training_network() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me public.training_enrollments := public.training_me();
begin
  return jsonb_build_object(
    'home', me.region,
    'regions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.region, 'fellows', x.fellows, 'associates', x.associates) order by x.region)
        from (select e.region,
                     count(*) filter (where e.role = 'fellow') as fellows,
                     count(*) filter (where e.role = 'associate') as associates
                from public.training_enrollments e
               where e.cohort_id = me.cohort_id and e.status = 'active' and e.region is not null
               group by e.region) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function training_network() from public, anon;
grant execute on function training_network() to authenticated;
