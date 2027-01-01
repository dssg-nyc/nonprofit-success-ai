-- 0015_feedback: one row per person per month, own rows only, staff read everything.

\ir _shared/fixtures.psql

select plan(12);

select tests.login_as(:alice_id);
select lives_ok(
  $$ insert into feedback_responses (role, rating, improve) values ('nonprofit', 4, 'Faster pages') $$,
  'a member can answer'
);
select throws_ok(
  $$ insert into feedback_responses (role, skipped) values ('nonprofit', true) $$,
  '23505', null, 'only once a month'
);
select throws_ok(
  $$ insert into feedback_responses (role, rating, month) values ('nonprofit', 4, '2020-01-01') $$,
  '42501', null, 'the month cannot be chosen by the client'
);

select tests.login_as(:bob_id);
select is_empty($$ select 1 from feedback_responses $$, 'a member cannot read another member''s answer');
select throws_ok(
  $$ insert into feedback_responses (role, rating) values ('diplomat', 5) $$,
  '42501', null, 'only staff can answer as a diplomat'
);
select throws_ok(
  $$ insert into feedback_responses (role) values ('volunteer') $$,
  '23514', null, 'an answer needs a rating'
);
select lives_ok(
  $$ insert into feedback_responses (role, skipped) values ('volunteer', true) $$,
  'the survey can be skipped'
);

select tests.login_as(:admin_id);
select is((select count(*)::int from feedback_responses), 2, 'staff read every response');

-- Active learners answer as Data Diplomats; former ones do not (0024).
reset role;
insert into training_cohorts (id, label) values ('99999999-9999-4999-8999-999999999999', 'Feedback test');
insert into training_enrollments (cohort_id, role, number, email_hash, user_id, status) values
  ('99999999-9999-4999-8999-999999999999', 'associate', 1, 'x', :outsider_id, 'active'),
  ('99999999-9999-4999-8999-999999999999', 'fellow', 1, 'y', :rival_id, 'removed');

select tests.login_as(:outsider_id);
select is(feedback_learners_ready(), true, 'the portal can tell learners may answer');
select lives_ok(
  $$ insert into feedback_responses (role, rating) values ('diplomat', 5) $$,
  'an active learner answers as a Data Diplomat'
);
select tests.login_as(:rival_id);
select throws_ok(
  $$ insert into feedback_responses (role, rating) values ('diplomat', 5) $$,
  '42501', null, 'a former learner cannot'
);

select tests.login_anonymous(:anon_user_id);
select throws_ok(
  $$ insert into feedback_responses (role, rating) values ('nonprofit', 3) $$,
  '42501', null, 'an anonymous session cannot answer'
);

select * from finish();
rollback;
