-- 0009_learning: lesson_progress and learning_profiles are each member's own, and closed
-- to anon and to the intake form's anonymous session.

\ir _shared/fixtures.psql

select plan(18);

-- 0018_hardening: lesson_progress writes need an active membership (granted out of band,
-- as the Givebutter webhook or staff would). The volunteer's has expired.
insert into learning_memberships (user_id, status, source) values (:alice_id, 'active', 'staff');
insert into learning_memberships (user_id, status, source, expires_at)
  values (:volunteer_id, 'active', 'givebutter', now() - interval '1 day');

-- A member records progress and a profile ---------------------------------
select tests.login_as(:alice_id);

select lives_ok(
  $$ insert into lesson_progress (track_id, lesson_id, minutes_saved)
     values ('ai-foundations', 'what-ai-is-good-at', 30) $$,
  'a member can record a completed lesson (user_id defaults to the caller)'
);

select is(
  (select user_id from lesson_progress where lesson_id = 'what-ai-is-good-at'),
  :alice_id::uuid,
  'the row belongs to the caller'
);

select throws_ok(
  $$ insert into lesson_progress (user_id, track_id, lesson_id)
     values ('22222222-2222-2222-2222-222222222222', 'ai-foundations', 'x') $$,
  '42501',
  null,
  'a member cannot record progress for somebody else'
);

select throws_ok(
  $$ insert into lesson_progress (track_id, lesson_id) values ('Bad Slug!', 'x') $$,
  '23514',
  null,
  'track and lesson ids must be slugs'
);

select throws_ok(
  $$ insert into lesson_progress (track_id, lesson_id, minutes_saved)
     values ('ai-foundations', 'big', 99999) $$,
  '22003',
  null,
  'minutes_saved is bounded'
);

select lives_ok(
  $$ insert into learning_profiles (role, tools, time_drain)
     values ('development', '{google-sheets,crm}', 'grant-writing') $$,
  'a member can save their skills-check answers'
);

select throws_ok(
  $$ insert into learning_profiles (user_id, role)
     values ('22222222-2222-2222-2222-222222222222', 'other') $$,
  '42501',
  null,
  'a member cannot write somebody else''s profile'
);

reset role;

-- Another member sees none of it -----------------------------------------
select tests.login_as(:bob_id);

select is(
  (select count(*)::int from lesson_progress where user_id = :alice_id),
  0,
  'a member cannot read another member''s progress'
);

select is(
  (select count(*)::int from learning_profiles where user_id = :alice_id),
  0,
  'a member cannot read another member''s profile'
);

reset role;

-- The intake form's anonymous session cannot write -----------------------
select tests.login_anonymous(:anon_user_id);

select throws_ok(
  $$ insert into lesson_progress (track_id, lesson_id) values ('ai-foundations', 'x') $$,
  '42501',
  null,
  'an anonymous session cannot record progress'
);

reset role;

-- 0018_hardening: writes need a membership ------------------------------------
select tests.login_as(:bob_id);

select throws_ok(
  $$ insert into lesson_progress (track_id, lesson_id) values ('ai-foundations', 'x') $$,
  '42501', null,
  'a signed-in non-member cannot record progress (0018_hardening)'
);

select tests.login_as(:volunteer_id);

select throws_ok(
  $$ insert into lesson_progress (track_id, lesson_id) values ('ai-foundations', 'x') $$,
  '42501', null,
  'a member whose membership has expired cannot record progress (0018_hardening)'
);

select tests.login_as(:admin_id);

select lives_ok(
  $$ insert into lesson_progress (track_id, lesson_id) values ('ai-foundations', 'staff-lesson') $$,
  'staff (users.role = admin) can record progress without a membership (0018_hardening)'
);

-- Alice lapses: her history stays readable and deletable, but no longer writable.
reset role;
update learning_memberships set status = 'lapsed' where user_id = :alice_id;
select tests.login_as(:alice_id);

select is(
  (select count(*)::int from lesson_progress where lesson_id = 'what-ai-is-good-at'),
  1,
  'a lapsed member can still read their own progress (0018_hardening)'
);

select throws_ok(
  $$ update lesson_progress set minutes_saved = 5 where lesson_id = 'what-ai-is-good-at' $$,
  '42501', null,
  'a lapsed member cannot update their progress (0018_hardening)'
);

select is(
  tests.affected($$ delete from lesson_progress where lesson_id = 'what-ai-is-good-at' $$),
  1,
  'a lapsed member can still delete their own progress (0018_hardening)'
);

reset role;

-- anon holds no privilege at all ------------------------------------------
set local role anon;

select throws_ok(
  $$ select 1 from lesson_progress $$,
  '42501',
  null,
  'anon cannot read lesson_progress'
);

select throws_ok(
  $$ select 1 from learning_profiles $$,
  '42501',
  null,
  'anon cannot read learning_profiles'
);

reset role;

select * from finish();

rollback;
