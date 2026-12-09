-- 0010_coach: the Learning Hub coach records its gateway calls in agent_runs like the
-- other agents, and the agent list is still closed.

\ir _shared/fixtures.psql

select plan(3);

select lives_ok(
  $$ insert into agent_runs (agent, model, prompt_version, status, hitl_tier, duration_ms)
     values ('coach', 'gemini-3.5-flash-lite', 'coach-review-0.01', 'success', 'L3', 1200) $$,
  'a coach run can be recorded'
);

select throws_ok(
  $$ insert into agent_runs (agent, model, status, duration_ms)
     values ('tutor', 'gemini-3.5-flash-lite', 'success', 10) $$,
  '23514', null,
  'an agent outside the roster is still rejected'
);

-- Members never write telemetry: only the recorder's service-role client does.
select tests.login_as(:alice_id);
select throws_ok(
  $$ insert into agent_runs (agent, model, status, duration_ms)
     values ('coach', 'x', 'success', 10) $$,
  '42501', null,
  'a member cannot write a coach run directly'
);

select * from finish();
rollback;
