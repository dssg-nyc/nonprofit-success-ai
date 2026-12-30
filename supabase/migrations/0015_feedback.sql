-- 0015_feedback — a short in-portal survey, at most once a month per person (#108).
--
-- One table, no functions. Every answer and every "skip" is one row. A client may only say
-- who they are answering as and what they answered: user, month and time are set here.
-- Nothing is emailed. The free text is for product feedback; the form asks people to leave
-- names and contact details out (#28).

create table feedback_responses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month      date not null default (date_trunc('month', now() at time zone 'America/New_York'))::date,
  role       text not null check (role in ('volunteer', 'nonprofit', 'diplomat')),
  skipped    boolean not null default false,
  rating     smallint check (rating between 1 and 5),
  working    text check (char_length(working) <= 1000),
  improve    text check (char_length(improve) <= 1000),
  created_at timestamptz not null default now(),
  unique (user_id, month),
  -- A skip carries no answers, and an answer always has a rating.
  check (case when skipped then rating is null and working is null and improve is null
              else rating is not null end)
);

comment on table feedback_responses is
  'Monthly in-portal survey (#108). One row per person per month; skipped = true when dismissed.';

alter table feedback_responses enable row level security;
alter table feedback_responses force row level security;

create policy feedback_select_own on feedback_responses
  for select to authenticated
  using (user_id = auth.uid());

create policy feedback_select_staff on feedback_responses
  for select to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'));

create policy feedback_insert_own on feedback_responses
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
    and (role <> 'diplomat' or exists (select 1 from users where id = auth.uid() and role = 'admin'))
  );

revoke all on feedback_responses from anon, authenticated;
grant select on feedback_responses to authenticated;
grant insert (role, skipped, rating, working, improve) on feedback_responses to authenticated;
