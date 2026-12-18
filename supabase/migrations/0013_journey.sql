-- 0013_journey — the client journey remembers progress and shows a decision (#90).
--
-- Two tables, no functions:
--
--   journey_quests  readiness quests a member checked off (docs/client-journey-vision.md,
--                   phase B). One row per checked quest; the member's own rows only. Quest
--                   ids are slugs defined in the SPA (src/lib/clientJourney.ts), so this is
--                   not a foreign key. Replaces the phase 1 browser storage.
--
--   journey_status  per partner business: DSSG's decision on the application
--                   (in_review / approved / redirected / declined), a short reason shown to
--                   the client, and the DSSG contact's first name and role for the map.
--                   Written by DSSG staff only (users.role = 'admin', as in 0010 — NOT
--                   is_admin(), which an owner of any org passes). The business owner reads
--                   their own row.
--
-- No applicant PII (#28): ids, slugs, an enum, and a staff-written reason. The contact is
-- a DSSG staff member's first name and role, which the client already meets in person.

create table journey_quests (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quest_id     text not null check (quest_id ~ '^[a-z_]{1,40}\.[a-z_]{1,40}$'),
  completed_at timestamptz not null default now(),
  primary key (user_id, quest_id)
);

comment on table journey_quests is
  'Readiness quests a member checked off on their journey (#90). Own rows only (RLS).';

alter table journey_quests enable row level security;
alter table journey_quests force row level security;

create policy journey_quests_select_own on journey_quests
  for select to authenticated
  using (user_id = auth.uid());

create policy journey_quests_insert_own on journey_quests
  for insert to authenticated
  with check (user_id = auth.uid() and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false));

create policy journey_quests_delete_own on journey_quests
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on journey_quests from anon, authenticated;
grant select, insert, delete on journey_quests to authenticated;


create table journey_status (
  business_id   uuid primary key references businesses (id) on delete cascade,
  decision      text not null default 'in_review'
                check (decision in ('in_review', 'approved', 'redirected', 'declined')),
  reason        text check (char_length(reason) <= 600),
  contact_name  text check (char_length(contact_name) <= 60),
  contact_role  text check (char_length(contact_role) <= 80),
  updated_at    timestamptz not null default now()
);

comment on table journey_status is
  'DSSG''s decision on a partner''s application and their DSSG contact, shown on the '
  'client journey (#90). Staff (users.role = ''admin'') write; the business owner reads.';

alter table journey_status enable row level security;
alter table journey_status force row level security;

create policy journey_status_select_owner on journey_status
  for select to authenticated
  using (exists (select 1 from businesses b where b.id = business_id and b.owner_id = auth.uid()));

create policy journey_status_select_staff on journey_status
  for select to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'));

create policy journey_status_insert_staff on journey_status
  for insert to authenticated
  with check (exists (select 1 from users where id = auth.uid() and role = 'admin'));

create policy journey_status_update_staff on journey_status
  for update to authenticated
  using (exists (select 1 from users where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from users where id = auth.uid() and role = 'admin'));

revoke all on journey_status from anon, authenticated;
grant select, insert, update on journey_status to authenticated;
