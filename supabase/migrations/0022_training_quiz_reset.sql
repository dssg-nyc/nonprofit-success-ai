-- Staff can clear one week's quiz attempts for a learner, so someone who used every attempt
-- (quiz_attempts, 0017) is not stuck for the rest of the cohort. Only the attempts for that
-- week go; the learner's work, session and teaching records stay. Logged in training_log.
create function reset_training_quiz(p_enrollment uuid, p_week int) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.training_enrollments;
begin
  perform public.training_staff_only();
  if p_week is null or p_week not between 1 and 4 then raise exception 'invalid_week'; end if;
  select * into e from public.training_enrollments where id = p_enrollment for update;
  if e.id is null or e.status = 'removed' then raise exception 'person_not_found'; end if;
  delete from public.training_quiz_attempts where enrollment_id = e.id and week = p_week;
  perform public.training_note(e.cohort_id, 'quiz_reset', e.id, 'week ' || p_week);
end;
$$;

revoke all on function reset_training_quiz(uuid, int) from public, anon;
grant execute on function reset_training_quiz(uuid, int) to authenticated;
