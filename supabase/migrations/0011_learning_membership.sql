-- 0011_learning_membership — Learning Hub lessons are a paid membership (#82).
--
-- The prompt library at /learn is free to every signed-in member. The lessons are
-- "available with membership": a member pays on DSSG's Givebutter membership page, and
-- this table records who has access.
--
-- Written ONLY with the service role: by DSSG staff after a payment, and later by a
-- Givebutter webhook (docs/learning-hub-open-questions.md). No API role can insert or
-- update a row, so nobody can grant themselves access. No payment details or PII are
-- kept: Givebutter holds the payment; this holds a user id, a status and a date.

create table learning_memberships (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  status      text not null check (status in ('active', 'lapsed')),
  source      text not null check (source in ('givebutter', 'staff')),
  -- Null: no end date (a staff grant, or an open-ended membership).
  expires_at  timestamptz,
  updated_at  timestamptz not null default now()
);

comment on table learning_memberships is
  'Who may open Learning Hub lessons (#82). Service-role writes only; members read their '
  'own row, DSSG staff (users.role = ''admin'') read all.';

alter table learning_memberships enable row level security;

create policy learning_memberships_select_own on learning_memberships
  for select to authenticated
  using (user_id = auth.uid());

create policy learning_memberships_select_staff on learning_memberships
  for select to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'));

revoke all on learning_memberships from anon, authenticated;
grant select on learning_memberships to authenticated;
