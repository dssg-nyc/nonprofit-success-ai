-- 0010_learning_impact: DSSG staff (users.role = 'admin') read every member's learning
-- rows for the impact dashboard; an owner of some other org (is_admin() true) does not.

\ir _shared/fixtures.psql

select plan(5);

-- 0018_hardening: progress writes need a membership.
insert into learning_memberships (user_id, status, source) values (:alice_id, 'active', 'staff');

select tests.login_as(:alice_id);
insert into lesson_progress (track_id, lesson_id, minutes_saved) values ('ai-foundations', 'what-ai-is-good-at', 45);
insert into learning_profiles (role, tools, time_drain) values ('programs', '{sheets}', 'spreadsheets');

select tests.login_as(:admin_id);
select is(
  (select minutes_saved from lesson_progress where user_id = :alice_id::uuid),
  45::smallint,
  'staff can read a member''s lesson progress'
);
select is(
  (select role from learning_profiles where user_id = :alice_id::uuid),
  'programs',
  'staff can read a member''s skills-check answers'
);
select is(
  tests.affected(
    $$ update lesson_progress set minutes_saved = 0 where user_id = '11111111-1111-1111-1111-111111111111' $$),
  0,
  'staff read only: an update of a member''s row changes nothing'
);

select tests.login_as(:rival_id);
select is_empty(
  $$ select 1 from lesson_progress where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'an owner of another org (is_admin() true) cannot read a member''s progress'
);

select tests.login_as(:bob_id);
select is_empty(
  $$ select 1 from learning_profiles where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'another member still cannot read it'
);

select * from finish();
rollback;
