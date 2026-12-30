-- 0016_volunteer_missions: staff assign, the server keeps the clock, certificates wait 48 hours.

\ir _shared/fixtures.psql

select plan(11);

select tests.login_as(:alice_id);
select create_volunteer_team();
select set_config('tests.code', my_volunteer_team() ->> 'invite_code', true);
select is(my_volunteer_mission(), null::jsonb, 'no mission until staff assign one');
select throws_ok(
  $$ select assign_volunteer_mission(current_setting('tests.code')::uuid, 'Anyone', 'Anything') $$,
  '42501', 'staff_only', 'a volunteer cannot name their own nonprofit'
);
select throws_ok($$ select * from volunteer_missions $$, '42501', null, 'missions cannot be read directly');

select tests.login_as(:admin_id);
select assign_volunteer_mission(current_setting('tests.code')::uuid, 'Test Org', 'A test outcome', 'test data cleanup');

select tests.login_as(:alice_id);
select is(my_volunteer_mission() ->> 'started_at', null, 'assigned but not started');
select is(my_volunteer_mission() ->> 'effort', 'test data cleanup', 'the effort reaches the team');
select isnt(start_volunteer_mission() ->> 'started_at', null, 'accepting starts the clock');
select is(my_volunteer_mission() ->> 'certificate_id', null, 'no certificate while the clock runs');

-- Move the start back past 48 hours, as the table owner. Alice's joining moves back with
-- it: now() is fixed inside this transaction, so she would otherwise read as having joined
-- after the 48 hours ended, and get no certificate.
select tests.logout();
reset role;
update volunteer_missions set started_at = now() - interval '49 hours';
update volunteer_team_members set joined_at = now() - interval '50 hours';

select tests.login_as(:alice_id);
select isnt(my_volunteer_mission() ->> 'certificate_id', null, 'a certificate once 48 hours are over');

select tests.login_as(:bob_id);
select join_volunteer_team(current_setting('tests.code')::uuid);
select is(my_volunteer_mission() ->> 'certificate_id', null, 'joining after the end earns no certificate');

select tests.login_as(:admin_id);
select assign_volunteer_mission(current_setting('tests.code')::uuid, 'Rewritten', 'Rewritten');
select tests.login_as(:alice_id);
select is(my_volunteer_mission() ->> 'nonprofit', 'Test Org', 'a started mission cannot be rewritten');

select tests.logout();
select throws_ok($$ select my_volunteer_mission() $$, '42501', null, 'signed-out callers are refused');

select * from finish();
rollback;
