-- 0017_training (#124): invites, roles, squads, attendance, work and the quiz.

\ir _shared/fixtures.psql

select plan(68);

update auth.users set email_confirmed_at = now() where not coalesce(is_anonymous, false);

-- Values pass between sessions through settings; the browser would hold them.
create function tests.keep(k text, v text) returns void language sql as $$ select set_config('tests.' || k, v, true); $$;
create function tests.id(k text) returns uuid language sql as $$ select current_setting('tests.' || k)::uuid $$;
create function tests.quiz(w int, a int) returns jsonb language sql as
  $$ select jsonb_object_agg(format('w%s-q%s', w, n), a) from generate_series(1, 3) n $$;
create function tests.week(w int) returns jsonb language sql as $$ select my_training() -> 'weeks' -> (w - 1) $$;

-- Nobody gets in without an invite.
select tests.login_as(:alice_id);
select is(my_training_role(), null, 'no training role without an enrollment');
select throws_ok($$ select my_training() $$, '42501', 'no_training_access', 'no training data without an enrollment');
select throws_ok($$ select create_training_cohort('x') $$, '42501', 'staff_only', 'a client cannot make a cohort');
select throws_ok($$ select training_staff_view() $$, '42501', 'staff_only', 'a client cannot open the staff view');
select throws_ok($$ select * from training_enrollments $$, '42501', null, 'enrollments cannot be read directly');
select throws_ok($$ select * from training_quiz_key $$, '42501', null, 'the quiz key cannot be read');
select throws_ok($$ select training_end(gen_random_uuid(), 'x') $$, '42501', null, 'helpers cannot be called');

-- Staff set up: Fellows alice and rival, Associates bob, outsider and volunteer.
select tests.login_as(:admin_id);
select tests.keep('cohort', create_training_cohort('Test cohort')::text);
select tests.keep('fellow', add_training_person(tests.id('cohort'), 'fellow', 'Alice@Example.org ', 'northeast', 'America/New_York', '{sat-am}')::text);
select tests.keep('backup', add_training_person(tests.id('cohort'), 'fellow', 'owner@rival.org', 'south', 'America/New_York', '{sat-am}')::text);
select tests.keep('bob', add_training_person(tests.id('cohort'), 'associate', 'bob@example.org', 'northeast', 'America/New_York', '{sat-am}')::text);
select tests.keep('out', add_training_person(tests.id('cohort'), 'associate', 'outsider@other.org', 'northeast', 'America/New_York', '{sat-am}')::text);
select tests.keep('vol', add_training_person(tests.id('cohort'), 'associate', 'volunteer@dssg.nyc', 'northeast', 'America/New_York', '{sat-am}')::text);
select throws_ok($$ select add_training_person(tests.id('cohort'), 'associate', 'BOB@example.org', 'south', 'America/New_York', '{}') $$, 'P0001', 'already_added', 'one enrollment per email');
select unalike(training_staff_view()::text, '%@%', 'the staff view holds no email');

-- Matching: a draft invites nobody.
select throws_ok($$ select issue_training_invite(tests.id('bob')) $$, 'P0001', 'not_matched', 'no Associate invite before a match');
select tests.keep('match', save_training_match(tests.id('cohort'), jsonb_build_array(jsonb_build_object(
  'fellow', tests.id('fellow'), 'associates', jsonb_build_array(tests.id('bob'), tests.id('out')))))::text);
select throws_ok($$ select issue_training_invite(tests.id('bob')) $$, 'P0001', 'not_matched', 'no Associate invite from a draft');
select decide_training_match(tests.id('match'), true);
select throws_ok($$ select decide_training_match(tests.id('match'), true) $$, 'P0001', 'match_not_open', 'a match is decided once');
select throws_ok(
  $$ select decide_training_match(save_training_match(tests.id('cohort'), jsonb_build_array(jsonb_build_object(
       'fellow', tests.id('backup'), 'associates', jsonb_build_array(tests.id('bob'))))), true) $$,
  'P0001', 'match_stale', 'nobody is seated in two squads');
select tests.keep('squad', training_staff_view() -> 'squads' -> 0 ->> 'id');

-- Invites: replaced when resent, tied to one email, used once.
select tests.keep('old', issue_training_invite(tests.id('bob')));
select tests.keep('tbob', issue_training_invite(tests.id('bob')));
select tests.keep('tfellow', issue_training_invite(tests.id('fellow')));
select tests.keep('tbackup', issue_training_invite(tests.id('backup')));
select tests.keep('tout', issue_training_invite(tests.id('out')));
select tests.login_as(:bob_id);
select throws_ok($$ select claim_training_invite(current_setting('tests.old'), '2026-12-30') $$, 'P0001', 'invite_not_found', 'a resent invite replaces the old link');
select throws_ok($$ select claim_training_invite(current_setting('tests.tfellow'), '2026-12-30') $$, 'P0001', 'invite_other_email', 'an invite works only for its own email');
select throws_ok($$ select claim_training_invite(current_setting('tests.tbob'), null) $$, 'P0001', 'consent_required', 'nobody joins without agreeing');
select throws_ok($$ select claim_training_invite(current_setting('tests.tbob'), '2000-01-01') $$, 'P0001', 'consent_required', 'nor by agreeing to an old notice');
select is(my_training_role(), null, 'and they are still not in');
select is(claim_training_invite(current_setting('tests.tbob'), '2026-12-30'), 'associate', 'the invited Associate gets in');
reset role;
select is((select consent_version from training_enrollments where id = tests.id('bob') and consented_at is not null), '2026-12-30', 'their agreement is recorded');
select tests.login_as(:bob_id);
select is(claim_training_invite(current_setting('tests.tbob'), '2026-12-30'), 'associate', 'opening the link again changes nothing');
select is(my_training() -> 'squad' -> 'members', 'null'::jsonb, 'an Associate gets no roster');
select tests.login_as(:outsider_id);
select throws_ok($$ select claim_training_invite(current_setting('tests.tbob'), '2026-12-30') $$, 'P0001', 'invite_used', 'a used invite admits nobody else');
select claim_training_invite(current_setting('tests.tout'), '2026-12-30');
select tests.login_as(:rival_id);
select claim_training_invite(current_setting('tests.tbackup'), '2026-12-30');
select tests.login_as(:alice_id);
select is(claim_training_invite(current_setting('tests.tfellow'), '2026-12-30'), 'fellow', 'the Fellow gets in, whatever the case of the email');
select is(jsonb_array_length(my_training() -> 'squad' -> 'members'), 2, 'the Fellow sees their own squad');
select tests.login_anonymous(:anon_user_id);
select throws_ok($$ select claim_training_invite('x', '2026-12-30') $$, '42501', 'sign_in_required', 'an anonymous session cannot claim');

-- Teaching waits for confirmed Sunday attendance.
select tests.login_as(:alice_id);
select throws_ok($$ select record_training_session(1, '{}') $$, 'P0001', 'workshop_not_confirmed', 'no attendance mark, no teaching');
select throws_ok($$ select mark_training_workshop(tests.id('fellow'), 1, 'present') $$, '42501', 'staff_only', 'a Fellow cannot confirm their own Sunday');
select tests.login_as(:admin_id);
select mark_training_workshop(tests.id('fellow'), 1, 'pending');
select tests.login_as(:alice_id);
select throws_ok($$ select record_training_session(1, '{}') $$, 'P0001', 'workshop_not_confirmed', 'pending does not authorize teaching');
select throws_ok($$ select set_training_item('w2-read', true) $$, 'P0001', 'week_not_open', 'a week stays shut until staff open it');

-- Bob: work, then the quiz.
select tests.login_as(:bob_id);
select set_training_item('w1-read', true);
select set_training_item('w1-read', true);
select is(tests.week(1) -> 'done', '["w1-read"]'::jsonb, 'a tick is saved once');
select submit_training_work(1, 'My story');
select throws_ok($$ select submit_training_quiz(1, tests.quiz(1, 1)) $$, 'P0001', 'quiz_locked', 'the quiz waits for the session');
select throws_ok($$ select review_training_work(tests.id('bob'), 1, true, null) $$, '42501', null, 'an Associate cannot review work');
select tests.login_as(:admin_id);
select mark_training_workshop(tests.id('fellow'), 1, 'present');
select set_training_quiz_key(format('w%s-q%s', w, n), 1) from generate_series(1, 4) w, generate_series(1, 3) n;
select tests.login_as(:alice_id);
select record_training_session(1, array[tests.id('bob')]);
select throws_ok($$ select review_training_work(tests.id('vol'), 1, true, null) $$, '42501', 'not_your_squad', 'a Fellow reviews only their own squad');
select throws_ok($$ select review_training_work(tests.id('bob'), 1, false, ' ') $$, 'P0001', 'feedback_required', 'a revision says what to change');
select review_training_work(tests.id('bob'), 1, true, 'Clear choice.');
select tests.login_as(:bob_id);
select is(tests.week(1) -> 'work' ->> 'feedback', 'Clear choice.', 'feedback reaches the learner');
select throws_ok($$ select submit_training_work(1, 'Again') $$, 'P0001', 'already_accepted', 'accepted work is not overwritten');
select is((submit_training_quiz(1, tests.quiz(1, 0)) ->> 'score')::int, 0, 'wrong answers score zero');
select is((submit_training_quiz(1, tests.quiz(1, 1)) ->> 'score')::int, 3, 'a retake is graded again');
select throws_ok($$ select submit_training_quiz(1, tests.quiz(1, 1)) $$, 'P0001', 'quiz_done', 'a perfect quiz is finished');
select tests.login_as(:outsider_id);
select submit_training_work(1, 'Late story');
select throws_ok($$ select submit_training_quiz(1, tests.quiz(1, 1)) $$, 'P0001', 'quiz_locked', 'pending attendance keeps the quiz shut');
select tests.login_as(:alice_id);
select mark_training_session(tests.id('out'), 1, 'makeup');
select tests.login_as(:outsider_id);
select submit_training_quiz(1, tests.quiz(1, 0)), submit_training_quiz(1, tests.quiz(1, 0)), submit_training_quiz(1, tests.quiz(1, 0));
select throws_ok($$ select submit_training_quiz(1, tests.quiz(1, 1)) $$, 'P0001', 'no_attempts_left', 'two retakes, then no more');

-- A confirmed absence ends the Fellow's access. The squad and its progress carry on.
select tests.login_as(:admin_id);
select open_training_week(tests.id('cohort'), 4);
select mark_training_workshop(tests.id('fellow'), 2, 'absent');
select tests.login_as(:alice_id);
select is(my_training_role(), 'ended', 'the absent Fellow is out');
select throws_ok($$ select my_training() $$, '42501', 'no_training_access', 'and loses the roster at once');
select throws_ok($$ select claim_training_invite(current_setting('tests.tfellow'), '2026-12-30') $$, 'P0001', 'invite_used', 'and the old invite does not let them back');
select tests.login_as(:bob_id);
select is(my_training() -> 'squad' -> 'fellow_number', 'null'::jsonb, 'the squad waits for a new Fellow');
select is((tests.week(1) -> 'quiz' ->> 'best')::int, 3, 'the Associate keeps their progress');
select tests.login_as(:admin_id);
select reassign_training_squad(tests.id('squad'), tests.id('backup'));
select mark_training_workshop(tests.id('backup'), w, 'present') from generate_series(1, 4) w;
select tests.login_as(:rival_id);
select is(jsonb_array_length(my_training() -> 'squad' -> 'members'), 2, 'the replacement sees the squad');
select record_training_session(w, array[tests.id('bob')]) from generate_series(2, 4) w;
select is(jsonb_array_length(my_training() -> 'squad' -> 'members' -> 0 -> 'weeks'), 4, 'with every week of progress');
select isnt(tests.week(1) -> 'taught_at', 'null'::jsonb, 'and takes over the week already taught');

-- Bob finishes. The record is written once.
select tests.login_as(:bob_id);
select submit_training_work(w, 'Work') from generate_series(2, 4) w;
select submit_training_quiz(w, tests.quiz(w, 1)) from generate_series(2, 4) w;
select is(my_training() -> 'completion', 'null'::jsonb, 'no completion while work waits for review');
select tests.login_as(:rival_id);
select review_training_work(tests.id('bob'), w, true, null) from generate_series(2, 4) w;
select tests.login_as(:bob_id);
select is((my_training() -> 'completion' ->> 'score')::int, 12, 'every requirement met earns the record');
select tests.keep('code', my_training() -> 'completion' ->> 'code');
select tests.login_as(:admin_id);
select mark_training_session(tests.id('bob'), 4, 'present');
select tests.login_as(:bob_id);
select is(my_training() -> 'completion' ->> 'code', current_setting('tests.code'), 'and it is never issued twice');

-- The replacement taught weeks 2 to 4, took over week 1, and can still finish.
select tests.login_as(:rival_id);
select submit_training_work(w, 'Fellow work') from generate_series(1, 4) w;
select submit_training_quiz(w, tests.quiz(w, 1)) from generate_series(1, 4) w;
select tests.login_as(:admin_id);
select ok(position('Fellow work' in training_staff_view()::text) > 0, 'staff can read the work they review');
select ok(position('"Work"' in training_staff_view()::text) = 0, 'and are not sent the work a Fellow reviews');
select review_training_work(tests.id('backup'), w, true, null) from generate_series(1, 4) w;
select tests.login_as(:rival_id);
select is((my_training() -> 'completion' ->> 'score')::int, 12, 'a replacement Fellow earns the record too');

-- Reassignment and capacity.
select tests.login_as(:admin_id);
select throws_ok($$ select reassign_training_squad(tests.id('squad'), tests.id('backup')) $$, 'P0001', 'fellow_not_available', 'a Fellow leads one squad');
select move_training_associate(tests.id('vol'), tests.id('squad'));
select move_training_associate(tests.id('vol'), tests.id('squad'));
select tests.logout();
select throws_ok($$ select my_training() $$, '42501', null, 'signed-out callers are refused');

reset role;
select is((select count(*)::int from training_squad_members where enrollment_id = tests.id('vol')), 1, 'moving twice leaves one membership');
update training_cohorts set squad_cap = 3 where id = tests.id('cohort');
select tests.login_as(:admin_id);
select tests.keep('extra', add_training_person(tests.id('cohort'), 'associate', 'extra@example.org', 'west', 'America/Denver', '{}')::text);
select throws_ok($$ select move_training_associate(tests.id('extra'), tests.id('squad')) $$, 'P0001', 'squad_full', 'a full squad takes nobody');

-- Meeting times (0022): counts for the Fellow's own squad, never anyone's own hours.
reset role;
update training_enrollments set time_zone = 'America/New_York', windows = '{tue-eve,thu-eve}' where id = tests.id('backup');
update training_enrollments set time_zone = 'America/New_York', windows = '{thu-eve}' where id = tests.id('bob');
update training_enrollments set time_zone = 'America/Los_Angeles', windows = '{thu-pm,thu-eve}' where id = tests.id('out');
update training_enrollments set windows = '{}' where id = tests.id('vol');
select tests.keep('monday', (date_trunc('week', now())::date + 56)::text);
select tests.login_as(:bob_id);
select throws_ok($$ select training_squad_times(2, current_setting('tests.monday')::date) $$, null, null, 'an Associate gets no suggestions');
select tests.login_as(:rival_id);
select throws_ok($$ select training_squad_times(2, current_setting('tests.monday')::date + 1) $$, 'P0001', 'invalid_week', 'the week starts on a Monday');
select tests.keep('times', training_squad_times(2, current_setting('tests.monday')::date)::text);
select is(current_setting('tests.times')::jsonb - 'times', '{"people": 3, "marked": 2, "fellow_marked": true}'::jsonb, 'only counts about the squad');
select is(jsonb_array_length(current_setting('tests.times')::jsonb -> 'times'), 1, 'one day suits the Fellow and someone else');
select is((current_setting('tests.times')::jsonb -> 'times' -> 0 ->> 'fit')::int, 2, 'both who marked times can make it, across time zones');
select is(((current_setting('tests.times')::jsonb -> 'times' -> 0 ->> 'starts_at')::timestamptz at time zone 'America/New_York')::text,
  (current_setting('tests.monday')::date + 3)::text || ' 18:00:00', 'Thursday at 6 PM in New York');
reset role;
update training_enrollments set windows = '{}' where id = tests.id('backup');
select tests.login_as(:rival_id);
select is(training_squad_times(2, current_setting('tests.monday')::date) -> 'times', '[]'::jsonb, 'no suggestion until the Fellow marks times');
select tests.logout();
select throws_ok($$ select training_squad_times(2, current_date) $$, '42501', null, 'signed-out callers cannot ask');
reset role;

select * from finish();
rollback;
