-- 0024_feedback_learners — active Fellows and Associates answer the monthly survey as Data
-- Diplomats (#157). Until now only staff could, so learners were never asked.
--
-- Staff answers keep the 'diplomat' label too. To tell them apart when reading, join on
-- users.role = 'admin' (supabase/README.md).

-- The portal asks this before showing learners the survey. On a database without this
-- migration the call fails and the survey stays hidden, not shown and then refused.
create function feedback_learners_ready() returns boolean
language sql stable set search_path = ''
as $$ select true $$;

revoke all on function feedback_learners_ready() from public, anon;
grant execute on function feedback_learners_ready() to authenticated;

drop policy feedback_insert_own on feedback_responses;
create policy feedback_insert_own on feedback_responses
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and (
      role <> 'diplomat'
      or exists (select 1 from users where id = auth.uid() and role = 'admin')
      -- Null (not enrolled) and 'ended' are both refused.
      or public.my_training_role() in ('fellow', 'associate')
    )
  );
