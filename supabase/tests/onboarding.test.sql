-- users.onboarded_at (0008_onboarding): set once, by the user, stamped with the server clock.

\ir _shared/fixtures.psql

select plan(5);

select tests.login_as(:alice_id);

select is(
  (select onboarded_at from users where id = :alice_id),
  null,
  'a new profile has not finished onboarding'
);

select lives_ok(
  $$ update users set onboarded_at = '2000-01-01T00:00:00Z'
     where id = '11111111-1111-1111-1111-111111111111' $$,
  'a user can mark their own onboarding finished'
);

select ok(
  (select onboarded_at > now() - interval '1 minute' from users where id = :alice_id),
  'onboarded_at is the server clock, not the value the client sent'
);

select throws_ok(
  $$ update users set onboarded_at = null
     where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514',
  null,
  'onboarded_at cannot be cleared once set'
);

select is(
  (select count(*)::int from users where id = :bob_id),
  0,
  'a user cannot see (so cannot mark) another user''s profile'
);

reset role;

select * from finish();

rollback;
