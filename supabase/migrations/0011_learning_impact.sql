-- 0011_learning_impact — DSSG staff can read Learning Hub progress for the impact
-- dashboard (#82, phase 4).
--
-- Staff here means `users.role = 'admin'`, which only the service role can set
-- (0001_core: immutable, forced to 'client' on self-insert). Deliberately NOT is_admin():
-- that is true for an owner of ANY organization, which may include partner orgs, and a
-- partner must not read other members' learning. The subquery reads the caller's own
-- users row, which users_select_self allows.
--
-- Read-only, and the rows hold no PII (user ids, lesson slugs, enum answers, minutes).
-- The dashboard shows aggregates only. No functions added.

create policy lesson_progress_select_staff on lesson_progress
  for select to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'));

create policy learning_profiles_select_staff on learning_profiles
  for select to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'));
