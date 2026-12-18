-- 0013_journey: members keep only their own quests; journey_status is staff-written and
-- readable by the business owner.

\ir _shared/fixtures.psql

select plan(11);

-- journey_quests ------------------------------------------------------------
select tests.login_as(:alice_id);
select lives_ok(
  $$ insert into journey_quests (quest_id) values ('scoping.top_priority') $$,
  'a member can check off a quest'
);
select is(
  (select count(*)::int from journey_quests where user_id = '11111111-1111-1111-1111-111111111111'),
  1,
  'a member reads their own quests'
);
select throws_ok(
  $$ insert into journey_quests (quest_id) values ('not a slug') $$,
  '23514', null,
  'a quest id must be a stage.quest slug'
);

select tests.login_as(:bob_id);
select is_empty(
  $$ select 1 from journey_quests where user_id = '11111111-1111-1111-1111-111111111111' $$,
  'a member cannot see another member''s quests'
);
select throws_ok(
  $$ insert into journey_quests (user_id, quest_id)
     values ('11111111-1111-1111-1111-111111111111', 'scoping.sample_data') $$,
  '42501', null,
  'a member cannot check off a quest for someone else'
);

-- journey_status ------------------------------------------------------------
select tests.login_as(:alice_id);
select throws_ok(
  $$ insert into journey_status (business_id, decision)
     values ('52c36b93-0c74-5222-b593-86c0c5ec460a', 'approved') $$,
  '42501', null,
  'a client cannot approve their own application'
);

select tests.login_as(:admin_id);
select lives_ok(
  $$ insert into journey_status (business_id, decision, reason, contact_name, contact_role)
     values ('52c36b93-0c74-5222-b593-86c0c5ec460a', 'redirected', 'A better fit elsewhere', 'Sam', 'Engagement lead') $$,
  'staff can record a decision and contact'
);

select tests.login_as(:alice_id);
select is(
  (select decision from journey_status where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a'),
  'redirected',
  'the business owner reads their decision'
);
-- RLS filters the client's UPDATE to zero rows rather than raising.
update journey_status set decision = 'approved' where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a';
select is(
  (select decision from journey_status where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a'),
  'redirected',
  'a client cannot change their decision'
);

select tests.login_as(:bob_id);
select is_empty(
  $$ select 1 from journey_status where business_id = '52c36b93-0c74-5222-b593-86c0c5ec460a' $$,
  'another client cannot read the decision'
);

select tests.login_as(:rival_id);
select is_empty(
  $$ select 1 from journey_status $$,
  'an owner of another org (is_admin() true) reads nothing'
);

select * from finish();
rollback;
