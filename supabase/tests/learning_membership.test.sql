-- 0011_learning_membership: members read only their own membership and can never grant
-- one; staff read all.

\ir _shared/fixtures.psql

select plan(6);

-- Granted out of band (service role), as staff or a Givebutter webhook would.
insert into learning_memberships (user_id, status, source) values (:alice_id, 'active', 'staff');

select tests.login_as(:alice_id);
select is(
  (select status from learning_memberships where user_id = :alice_id::uuid),
  'active',
  'a member can read their own membership'
);

select tests.login_as(:bob_id);
select is_empty(
  $$ select 1 from learning_memberships where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'a member cannot see another member''s membership'
);
select throws_ok(
  $$ insert into learning_memberships (user_id, status, source)
     values ('22222222-2222-2222-2222-222222222222', 'active', 'staff') $$,
  '42501', null,
  'a member cannot grant themselves a membership'
);

select tests.login_as(:alice_id);
select throws_ok(
  $$ update learning_memberships set expires_at = null $$,
  '42501', null,
  'a member cannot extend their own membership'
);

select tests.login_as(:rival_id);
select is_empty(
  $$ select 1 from learning_memberships $$,
  'an owner of another org (is_admin() true) reads nothing'
);

select tests.login_as(:admin_id);
select isnt_empty(
  $$ select 1 from learning_memberships where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'staff can read memberships'
);

select * from finish();
rollback;
