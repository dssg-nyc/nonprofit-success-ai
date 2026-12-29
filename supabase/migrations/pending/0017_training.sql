-- 0017_training (#124, phase 1). STAGED, NOT APPLIED. It lives under migrations/pending/ so
-- the migration runner skips it. Move it up only after consent and retention are decided.
--
-- Enrollment rows only: a cohort, and who is in it as a Fellow or an Associate. No names,
-- emails or applications (#28). Writes are service-role only, so a learner cannot enroll
-- themselves or change their own role.

create table training_cohorts (
  id          uuid primary key default gen_random_uuid(),
  label       text not null check (char_length(btrim(label)) between 1 and 80),
  starts_on   date,
  created_at  timestamptz not null default now()
);

create table training_enrollments (
  id          uuid primary key default gen_random_uuid(),
  cohort_id   uuid not null references training_cohorts (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null check (role in ('fellow', 'associate')),
  status      text not null default 'active' check (status in ('active', 'withdrawn')),
  created_at  timestamptz not null default now(),
  unique (cohort_id, user_id)
);

alter table training_cohorts enable row level security;
alter table training_cohorts force row level security;
alter table training_enrollments enable row level security;
alter table training_enrollments force row level security;

revoke all on training_cohorts from anon, authenticated;
revoke all on training_enrollments from anon, authenticated;
grant select on training_enrollments to authenticated;

-- A learner reads only their own enrollment rows.
create policy training_enrollments_own_read on training_enrollments
  for select to authenticated
  using (user_id = (select auth.uid()));
