-- Cross-tenant boundary for the volunteer and feedback tables (#99, task 1):
-- volunteer_teams, volunteer_team_members (0014), feedback_responses (0015),
-- volunteer_missions (0016).
--
-- The per-migration files (volunteer_teams, feedback, volunteer_missions) prove the happy
-- path and the first refusal. This file adds the tenant matrix, as cross_tenant.test.sql
-- does for the learning and journey tables: one team against another team's rows, direct
-- table access by every role, staff limits, an organization admin who is not staff, the
-- anonymous session and the anon role.
--
-- Tenants (see _shared/fixtures.psql):
--   alice      on team A, which staff give a mission
--   bob        on team B, which has none
--   volunteer  an organization admin (organization_members.role = 'admin') who is NOT
--              staff (users.role = 'client'); rival is the same in another organization
--   admin      staff (users.role = 'admin')
--
-- The three volunteer tables hold no policy and no grant: the functions are the only way
-- in, so every direct statement raises 42501, whoever asks. The invite code is the
-- permission to join a team by design (0014), so holding one is not tested as a breach.

\ir _shared/fixtures.psql

select plan(31);

-- Two teams ---------------------------------------------------------------------
select tests.login_as(:alice_id);
select create_volunteer_team();
select set_config('tests.code_a', my_volunteer_team() ->> 'invite_code', true);

select tests.login_as(:bob_id);
select create_volunteer_team();
select set_config('tests.code_b', my_volunteer_team() ->> 'invite_code', true);

select isnt(current_setting('tests.code_b'), current_setting('tests.code_a'),
  'volunteer_teams: each team has its own invite code');
select is((my_volunteer_team() ->> 'members')::int, 1,
  'volunteer_teams: a team counts only its own members');

-- Only staff assign, and only users.role decides who is staff ------------------------
select tests.login_as(:volunteer_id);
select throws_ok(
  $$ select assign_volunteer_mission(current_setting('tests.code_a')::uuid, 'Any Org', 'Any outcome') $$,
  '42501', 'staff_only',
  'volunteer_missions: an organization admin who is not staff cannot assign');
select tests.login_as(:rival_id);
select throws_ok(
  $$ select assign_volunteer_mission(current_setting('tests.code_a')::uuid, 'Any Org', 'Any outcome') $$,
  '42501', 'staff_only',
  'volunteer_missions: the owner of another organization cannot assign');

select tests.login_as(:admin_id);
select assign_volunteer_mission(current_setting('tests.code_a')::uuid, 'Team A Org', 'Team A outcome');

-- Team B against team A's mission -------------------------------------------------
select tests.login_as(:bob_id);
select is(my_volunteer_mission(), null::jsonb,
  'volunteer_missions: another team''s mission is not readable');
select is(start_volunteer_mission(), null::jsonb,
  'volunteer_missions: another team''s clock cannot be started');
select throws_ok(
  $$ select assign_volunteer_mission(current_setting('tests.code_b')::uuid, 'Own Org', 'Own outcome') $$,
  '42501', 'staff_only',
  'volunteer_missions: a volunteer cannot assign their own team a mission');

-- Direct table access: no grant for a volunteer
select throws_ok($$ select 1 from volunteer_team_members $$, '42501', null,
  'volunteer_team_members: members cannot be read directly');
select throws_ok(
  $$ update volunteer_team_members set team_id = gen_random_uuid()
     where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'volunteer_team_members: a volunteer cannot move themselves to another team directly');
select throws_ok(
  $$ delete from volunteer_team_members where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'volunteer_team_members: a volunteer cannot remove another team''s member');
select throws_ok($$ update volunteer_teams set invite_code = gen_random_uuid() $$, '42501', null,
  'volunteer_teams: an invite code cannot be rewritten directly');
select throws_ok($$ delete from volunteer_teams $$, '42501', null,
  'volunteer_teams: a team cannot be deleted directly');
select throws_ok($$ update volunteer_missions set started_at = now() - interval '49 hours' $$, '42501', null,
  'volunteer_missions: the clock cannot be moved directly');
select throws_ok(
  $$ insert into volunteer_missions (team_id, nonprofit, objective)
     values (gen_random_uuid(), 'Own Org', 'Own outcome') $$,
  '42501', null,
  'volunteer_missions: a mission cannot be inserted directly');

-- Team A's clock is still unstarted, read as the table owner
select tests.logout();
reset role;
select is((select count(*)::int from volunteer_missions where started_at is not null), 0,
  'volunteer_missions: team B''s start left team A''s mission unstarted');

-- Staff reach the tables only through the functions too -----------------------------
select tests.login_as(:admin_id);
select throws_ok($$ select 1 from volunteer_teams $$, '42501', null,
  'volunteer_teams: staff cannot read teams directly');
select throws_ok($$ select 1 from volunteer_missions $$, '42501', null,
  'volunteer_missions: staff cannot read missions directly');

-- Sessions without a member identity -------------------------------------------
select tests.login_anonymous(:anon_user_id);
select throws_ok(
  $$ select join_volunteer_team(current_setting('tests.code_a')::uuid) $$,
  '42501', 'sign_in_required',
  'volunteer_teams: an anonymous session cannot join, even with a real code');
select is(my_volunteer_mission(), null::jsonb,
  'volunteer_missions: an anonymous session has no mission');

set local role anon;
select throws_ok(
  $$ select join_volunteer_team(current_setting('tests.code_a')::uuid) $$,
  '42501', null,
  'volunteer_teams: anon cannot join');
select throws_ok(
  $$ select assign_volunteer_mission(current_setting('tests.code_a')::uuid, 'Any Org', 'Any outcome') $$,
  '42501', null,
  'volunteer_missions: anon cannot assign');

-- feedback_responses ---------------------------------------------------------------
-- Seeded as the table owner (RLS is forced, so the policies are switched off for the seed).
reset role;
alter table feedback_responses disable row level security;
insert into feedback_responses (user_id, role, rating, improve) values
  (:alice_id, 'nonprofit', 4, 'Alice''s answer'),
  (:bob_id,   'volunteer', 2, 'Bob''s answer');
alter table feedback_responses enable row level security;

select tests.login_as(:bob_id);
select is(
  (select array_agg(user_id) from feedback_responses),
  array['22222222-2222-2222-2222-222222222222'::uuid],
  'feedback_responses: a member reads their own answer and no one else''s');
select throws_ok(
  $$ update feedback_responses set rating = 1
     where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'feedback_responses: another member''s answer cannot be updated');
select throws_ok(
  $$ delete from feedback_responses where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'feedback_responses: another member''s answer cannot be deleted');
select throws_ok(
  $$ update feedback_responses set rating = 5
     where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'feedback_responses: an answer is final, even for its author');
select throws_ok(
  $$ insert into feedback_responses (user_id, role, rating)
     values ('88888888-8888-8888-8888-888888888888', 'nonprofit', 1) $$,
  '42501', null,
  'feedback_responses: a member cannot answer as someone else');

-- An organization admin is not staff: own rows only
select tests.login_as(:volunteer_id);
select is_empty($$ select 1 from feedback_responses $$,
  'feedback_responses: an organization admin who is not staff reads no one else''s answers');
select tests.login_as(:rival_id);
select is_empty($$ select 1 from feedback_responses $$,
  'feedback_responses: the owner of another organization reads no one else''s answers');

-- Staff read, and nothing more
select tests.login_as(:admin_id);
select throws_ok(
  $$ delete from feedback_responses where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'feedback_responses: staff cannot delete an answer');

select tests.login_anonymous(:anon_user_id);
select is_empty($$ select 1 from feedback_responses $$,
  'feedback_responses: an anonymous session reads nothing');

set local role anon;
select throws_ok($$ select 1 from feedback_responses $$, '42501', null,
  'feedback_responses: anon holds no privilege');

select * from finish();
rollback;
