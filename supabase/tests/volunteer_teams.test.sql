-- 0014_volunteer_teams: invite, join, the five-person cap, and no way around the functions.

\ir _shared/fixtures.psql

select plan(12);

select tests.login_as(:alice_id);
select is(my_volunteer_team(), null::jsonb, 'no team to begin with');
select is((create_volunteer_team() ->> 'members')::int, 1, 'creating a team seats its creator');
select is((create_volunteer_team() ->> 'members')::int, 1, 'asking twice does not make a second team');
select throws_ok($$ select * from volunteer_teams $$, '42501', null, 'teams cannot be read directly');
select throws_ok(
  $$ insert into volunteer_team_members (user_id, team_id) values (gen_random_uuid(), gen_random_uuid()) $$,
  '42501', null, 'members cannot be written directly'
);

-- The invite code travels to friends outside the database; a setting stands in for the link.
select set_config('tests.code', my_volunteer_team() ->> 'invite_code', true);

select tests.login_as(:bob_id);
select create_volunteer_team();
select is(
  (join_volunteer_team(current_setting('tests.code')::uuid) ->> 'members')::int,
  2, 'a friend alone on their own team moves to the inviting team'
);
select throws_ok(
  $$ select join_volunteer_team(gen_random_uuid()) $$,
  'P0001', 'invite_not_found', 'an unknown code joins nothing'
);

select tests.login_as(:admin_id);
select join_volunteer_team(current_setting('tests.code')::uuid);
select tests.login_as(:outsider_id);
select join_volunteer_team(current_setting('tests.code')::uuid);
select tests.login_as(:volunteer_id);
select is(
  (join_volunteer_team(current_setting('tests.code')::uuid) ->> 'members')::int,
  5, 'the fifth volunteer gets the last seat'
);
select is(
  (join_volunteer_team(current_setting('tests.code')::uuid) ->> 'members')::int,
  5, 'opening the link again changes nothing'
);

select tests.login_as(:rival_id);
select throws_ok(
  $$ select join_volunteer_team(current_setting('tests.code')::uuid) $$,
  'P0001', 'team_full', 'a sixth volunteer is turned away'
);

select tests.login_anonymous(:anon_user_id);
select throws_ok(
  $$ select create_volunteer_team() $$,
  '42501', null, 'an anonymous session cannot make a team'
);
select tests.logout();
select throws_ok($$ select my_volunteer_team() $$, '42501', null, 'signed-out callers are refused');

select * from finish();
rollback;
