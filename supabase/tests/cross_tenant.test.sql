-- Cross-tenant boundary for the tables added after the October review (#99, task 1):
-- journey_quests, journey_status (0013), lesson_progress, learning_profiles (0009/0010),
-- learning_memberships (0011).
--
-- The per-migration files (learning, learning_impact, learning_membership, journey) prove
-- the happy path and the first cross-user read/insert. This file adds the rest of the
-- tenant matrix: UPDATE and DELETE across tenants, moving a row to another tenant, a
-- third tenant in another org, staff write limits, the anonymous session and the anon role,
-- and the service role as the positive control for the writes only it may make.
--
-- Tenants (see _shared/fixtures.psql):
--   alice  owns 'Alice Nonprofit'   -- nonprofit A
--   bob    owns 'Bob Nonprofit'     -- nonprofit B
--   rival  owns 'Rival Org'         -- a third tenant, in another organization
--   admin  staff (users.role = 'admin')
--
-- Convention: a statement RLS hides from the caller (USING) matches zero rows and does not
-- raise, so tests.affected() = 0 is the assertion; a missing grant or a failed WITH CHECK
-- raises 42501.

\ir _shared/fixtures.psql

select plan(32);

-- Seed both tenants as the superuser (RLS is forced) ---------------------------
insert into lesson_progress (user_id, track_id, lesson_id, minutes_saved) values
  (:alice_id, 'ai-foundations', 'what-ai-is-good-at', 10),
  (:bob_id,   'ai-foundations', 'what-ai-is-good-at', 20);
insert into learning_profiles (user_id, role) values
  (:alice_id, 'programs'),
  (:bob_id,   'operations');
insert into learning_memberships (user_id, status, source) values
  (:alice_id, 'active', 'staff'),
  (:bob_id,   'active', 'staff');
insert into journey_quests (user_id, quest_id) values
  (:alice_id, 'scoping.top_priority'),
  (:bob_id,   'scoping.top_priority');
insert into journey_status (business_id, decision) values
  ('52c36b93-0c74-5222-b593-86c0c5ec460a', 'in_review'),
  ('5c007eed-b2b0-54aa-bdd7-5df7797b2536', 'in_review');

-- Nonprofit B (bob) against nonprofit A's rows ----------------------------------
select tests.login_as(:bob_id);

-- lesson_progress
select is(
  tests.affected($$ update lesson_progress set minutes_saved = 0
                    where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0, 'lesson_progress: another member''s row cannot be updated');
select is(
  tests.affected($$ delete from lesson_progress
                    where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0, 'lesson_progress: another member''s row cannot be deleted');
select throws_ok(
  $$ update lesson_progress set user_id = '11111111-1111-1111-1111-111111111111'
     where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'lesson_progress: a member cannot hand their own row to another member');

-- learning_profiles
select is(
  tests.affected($$ update learning_profiles set role = 'other'
                    where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0, 'learning_profiles: another member''s profile cannot be updated');
select throws_ok(
  $$ update learning_profiles set user_id = '11111111-1111-1111-1111-111111111111'
     where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'learning_profiles: a member cannot hand their own profile to another member');
select throws_ok(
  $$ delete from learning_profiles where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'learning_profiles: no member holds DELETE');

-- learning_memberships (service-role writes only)
select throws_ok(
  $$ insert into learning_memberships (user_id, status, source)
     values ('11111111-1111-1111-1111-111111111111', 'lapsed', 'staff') $$,
  '42501', null,
  'learning_memberships: a member cannot insert a row for another member');
select throws_ok(
  $$ update learning_memberships set status = 'lapsed'
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'learning_memberships: a member cannot update another member''s row');
select throws_ok(
  $$ delete from learning_memberships where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'learning_memberships: a member cannot delete a membership');

-- journey_quests
select is(
  tests.affected($$ delete from journey_quests
                    where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0, 'journey_quests: another member''s quest cannot be deleted');
select throws_ok(
  $$ update journey_quests set user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'journey_quests: no member holds UPDATE, so a quest cannot be moved to another member');
select is(
  (select count(*)::int from journey_quests
    where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  1, 'journey_quests: a member sees exactly their own quest of the two seeded');

-- journey_status
select is(
  (select count(*)::int from journey_status
    where business_id in ('52c36b93-0c74-5222-b593-86c0c5ec460a', '5c007eed-b2b0-54aa-bdd7-5df7797b2536')),
  1, 'journey_status: an owner sees only their own business''s decision');
select is(
  tests.affected($$ update journey_status set decision = 'approved'
                    where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a' $$),
  0, 'journey_status: another business''s decision cannot be updated');
select is(
  tests.affected($$ update journey_status set decision = 'approved'
                    where business_id = '5c007eed-b2b0-54aa-bdd7-5df7797b2536' $$),
  0, 'journey_status: even the owner cannot update their own decision');
select throws_ok(
  $$ insert into journey_status (business_id, decision)
     values ('5c007eed-b2b0-54aa-bdd7-5df7797b2536', 'approved') $$,
  '42501', null,
  'journey_status: a non-staff owner cannot insert a decision for their own business');
select throws_ok(
  $$ delete from journey_status where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a' $$,
  '42501', null,
  'journey_status: no member holds DELETE');

-- A third tenant, in another organization ---------------------------------------
select tests.login_as(:rival_id);

select throws_ok(
  $$ insert into lesson_progress (user_id, track_id, lesson_id)
     values ('11111111-1111-1111-1111-111111111111', 'ai-foundations', 'rival') $$,
  '42501', null,
  'a third tenant cannot write lesson_progress for a member of another org');
select throws_ok(
  $$ insert into journey_quests (user_id, quest_id)
     values ('11111111-1111-1111-1111-111111111111', 'scoping.rival') $$,
  '42501', null,
  'a third tenant cannot write journey_quests for a member of another org');
select throws_ok(
  $$ insert into journey_status (business_id, decision)
     values ('52c36b93-0c74-5222-b593-86c0c5ec460a', 'declined') $$,
  '42501', null,
  'a third tenant cannot write journey_status for another org''s business');
select is(
  (select (select count(*) from lesson_progress)
        + (select count(*) from learning_profiles)
        + (select count(*) from learning_memberships)
        + (select count(*) from journey_quests)
        + (select count(*) from journey_status))::int,
  0, 'a third tenant reads no row of any of the five tables');

-- Staff (users.role = admin): reads what the policies grant, writes only journey_status --
select tests.login_as(:admin_id);

select throws_ok(
  $$ insert into lesson_progress (user_id, track_id, lesson_id)
     values ('11111111-1111-1111-1111-111111111111', 'ai-foundations', 'staff') $$,
  '42501', null,
  'lesson_progress: staff read only, they cannot insert for a member');
select is(
  tests.affected($$ delete from lesson_progress
                    where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0, 'lesson_progress: staff cannot delete a member''s row');
select throws_ok(
  $$ insert into learning_memberships (user_id, status, source)
     values ('33333333-3333-3333-3333-333333333333', 'active', 'staff') $$,
  '42501', null,
  'learning_memberships: staff cannot grant a membership through the API (service role only)');
select throws_ok(
  $$ update learning_memberships set status = 'lapsed' $$,
  '42501', null,
  'learning_memberships: staff cannot update a membership through the API');
select is_empty(
  $$ select 1 from journey_quests
      where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222') $$,
  'journey_quests: staff have no read policy, a member''s quests stay private');
select is(
  tests.affected($$ update journey_status set decision = 'approved', reason = 'Ready'
                    where business_id = '5c007eed-b2b0-54aa-bdd7-5df7797b2536' $$),
  1, 'journey_status: staff can update any business''s decision');
select throws_ok(
  $$ delete from journey_status where business_id = '5c007eed-b2b0-54aa-bdd7-5df7797b2536' $$,
  '42501', null,
  'journey_status: staff cannot delete a decision either');

-- The business owner then reads what staff wrote, and still only their own ---------
select tests.login_as(:bob_id);
select is(
  (select decision from journey_status where business_id = '5c007eed-b2b0-54aa-bdd7-5df7797b2536'),
  'approved', 'journey_status: the owner reads staff''s update on their own business');

-- Sessions without a member identity -------------------------------------------
select tests.login_anonymous(:anon_user_id);
select throws_ok(
  $$ insert into journey_quests (quest_id) values ('scoping.anonymous') $$,
  '42501', null,
  'journey_quests: an anonymous session cannot write');

set local role anon;
select throws_ok(
  $$ select 1 from journey_status $$,
  '42501', null,
  'journey_status: anon holds no privilege');

-- The service role is the one writer of memberships ----------------------------------
select tests.as_service();
select lives_ok(
  $$ insert into learning_memberships (user_id, status, source)
     values ('88888888-8888-8888-8888-888888888888', 'active', 'givebutter') $$,
  'learning_memberships: the service role can grant a membership');

select * from finish();
rollback;
