-- 0019_idempotency_claims: one request per idempotency key at a time, and the keyed public intake.

\ir _shared/fixtures.psql

select plan(22);

-- claim_idempotency_key -------------------------------------------------------
select tests.logout();
select throws_ok(
  $$ select claim_idempotency_key('key-aaaaaaaa') $$,
  '42501', null,
  'claiming with no caller is refused'
);

select tests.login_as(:alice_id);
select throws_ok(
  $$ select claim_idempotency_key('short') $$,
  '22023', null,
  'a key shorter than 8 characters is refused'
);
select is(claim_idempotency_key('key-aaaaaaaa'), true, 'the first claim on a key wins');
select is(claim_idempotency_key('key-aaaaaaaa'), false, 'a second claim by the holder is false');

select tests.login_as(:bob_id);
select is(claim_idempotency_key('key-aaaaaaaa'), false, 'another user claiming a held key gets false');

-- Release by a non-holder is a no-op.
select release_idempotency_key('key-aaaaaaaa');
select is(claim_idempotency_key('key-aaaaaaaa'), false, 'a release by a non-holder leaves the claim in place');

-- Release by the holder frees it.
select tests.login_as(:alice_id);
select release_idempotency_key('key-aaaaaaaa');
select is(claim_idempotency_key('key-aaaaaaaa'), true, 'after the holder releases, the key can be claimed again');

-- Abandoned claims (older than 60 seconds) are taken over.
reset role;
update idempotency_claims set claimed_at = now() - interval '2 minutes' where key = 'key-aaaaaaaa';
select tests.login_as(:bob_id);
select is(claim_idempotency_key('key-aaaaaaaa'), true, 'a claim older than 60 seconds is taken over');

-- Privileges ------------------------------------------------------------------
reset role;
select is(
  has_table_privilege('authenticated', 'public.idempotency_claims', 'SELECT')
    or has_table_privilege('authenticated', 'public.idempotency_claims', 'INSERT'),
  false,
  'authenticated has no SELECT or INSERT on idempotency_claims'
);
select is(
  has_function_privilege('anon', 'public.claim_idempotency_key(text)', 'EXECUTE'),
  false, 'anon cannot execute claim_idempotency_key'
);
select is(
  has_function_privilege('anon', 'public.release_idempotency_key(text)', 'EXECUTE'),
  false, 'anon cannot execute release_idempotency_key'
);

-- Keyed intake: closed to browser roles -------------------------------------------
select is(
  has_function_privilege('authenticated', 'public.submit_scout_intake_keyed(jsonb,uuid,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.submit_scout_intake_keyed(jsonb,uuid,text)', 'EXECUTE'),
  false, 'authenticated and anon cannot execute submit_scout_intake_keyed'
);
select is(
  has_function_privilege('authenticated', 'public.scout_intake_by_key(text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.scout_intake_by_key(text)', 'EXECUTE'),
  false, 'authenticated and anon cannot execute scout_intake_by_key'
);
select tests.login_as(:alice_id);
select throws_ok(
  $$ select submit_scout_intake_keyed(tests.intake_payload(), null, 'intake-key-1') $$,
  '42501', null,
  'a signed-in member calling submit_scout_intake_keyed is refused'
);
select throws_ok(
  $$ select scout_intake_by_key('intake-key-1') $$,
  '42501', null,
  'a signed-in member calling scout_intake_by_key is refused'
);

-- Keyed intake as the route ----------------------------------------------------------
reset role;
select tests.as_service();

create temp table first_fil on commit drop as
  select submit_scout_intake_keyed(tests.intake_payload(), null, 'intake-key-1') as r;
create temp table second_fil on commit drop as
  select submit_scout_intake_keyed(tests.intake_payload(), null, 'intake-key-1') as r;

select is((select (r ->> 'replayed')::boolean from first_fil), false, 'the first keyed filing is not a replay');
select is((select (r ->> 'replayed')::boolean from second_fil), true, 'the second filing under the key is a replay');
select is(
  (select r ->> 'intake_id' from second_fil),
  (select r ->> 'intake_id' from first_fil),
  'the replay returns the same intake_id'
);
select is(
  (select count(*)::int from scout_intakes where idempotency_key = 'intake-key-1'),
  1,
  'only one scout_intakes row carries the key'
);
select is(
  scout_intake_by_key('intake-key-1') ->> 'intake_id',
  (select r ->> 'intake_id' from first_fil),
  'scout_intake_by_key returns the filed intake'
);
select is(scout_intake_by_key('never-filed-key'), null, 'scout_intake_by_key is null for an unknown key');
select throws_ok(
  $$ select submit_scout_intake_keyed(tests.intake_payload(), null, 'short') $$,
  '22023', null,
  'a keyed filing with a short key is refused'
);

select * from finish();

rollback;
