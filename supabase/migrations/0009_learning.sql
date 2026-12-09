-- 0009_learning — Learning Hub progress and personalization (NPS #82, phase 2).
--
-- Two tables, each row owned by one signed-in member and visible only to them:
--
--   lesson_progress    one row per lesson a member marked complete, with an optional
--                      self-reported "minutes this saves me per month" (the lesson's
--                      reflection, used later as an aggregate impact measure).
--   learning_profiles  the member's answers to the Learning Hub's skills check (role,
--                      tools used, biggest time drain), used to order their tracks.
--
-- No PII (#28): ids, lesson slugs, enum-like answers and numbers only. Lesson content
-- lives in the SPA (src/components/learn/content/), so track_id / lesson_id are slugs, not
-- foreign keys. Anonymous sessions (the public intake form's token) cannot write here.
-- No functions are added: plain RLS on the caller's own rows is the whole access model.

create table lesson_progress (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  track_id      text not null check (track_id ~ '^[a-z0-9-]{1,64}$'),
  lesson_id     text not null check (lesson_id ~ '^[a-z0-9-]{1,64}$'),
  minutes_saved smallint check (minutes_saved between 0 and 6000),
  completed_at  timestamptz not null default now(),
  primary key (user_id, track_id, lesson_id)
);

comment on table lesson_progress is
  'Lessons a member completed in the Learning Hub (#82). One row per lesson; the member''s '
  'own rows only (RLS). minutes_saved is self-reported and optional.';

create table learning_profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  role       text not null
             check (role in ('executive', 'development', 'programs', 'operations', 'volunteer', 'other')),
  tools      text[] not null default '{}' check (cardinality(tools) <= 12),
  time_drain text check (time_drain ~ '^[a-z0-9-]{1,64}$'),
  updated_at timestamptz not null default now()
);

comment on table learning_profiles is
  'A member''s Learning Hub skills-check answers (#82), used to recommend an order of '
  'tracks. The member''s own row only (RLS).';

alter table lesson_progress   enable row level security;
alter table learning_profiles enable row level security;

-- An anonymous session is a token for the intake form, not a member.
create policy lesson_progress_select_own on lesson_progress
  for select to authenticated
  using (user_id = auth.uid());

create policy lesson_progress_insert_own on lesson_progress
  for insert to authenticated
  with check (user_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));

create policy lesson_progress_update_own on lesson_progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy lesson_progress_delete_own on lesson_progress
  for delete to authenticated
  using (user_id = auth.uid());

create policy learning_profiles_select_own on learning_profiles
  for select to authenticated
  using (user_id = auth.uid());

create policy learning_profiles_insert_own on learning_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));

create policy learning_profiles_update_own on learning_profiles
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Revoke-first, as in 0001_core: Supabase's default privileges grant new tables to every
-- API role.
revoke all on lesson_progress, learning_profiles from anon, authenticated;
grant select, insert, update, delete on lesson_progress   to authenticated;
grant select, insert, update         on learning_profiles to authenticated;
