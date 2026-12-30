-- 0020_agent_alert: the status a scheduled check reads, and that it gives nothing else away.

\ir _shared/fixtures.psql

select plan(10);

-- The function reads every run of the last 24 hours, so rows left by local development
-- would change the result. Removed inside this file's transaction and rolled back with it.
reset role;
delete from agent_runs;

select is(agent_alert_status() ->> 'status', 'ok', 'no runs: ok');
select is(agent_alert_status() -> 'agents', '[]'::jsonb, 'no runs: no agents named');

-- Four runs, all errors: under the minimum of five, so not an alert.
insert into agent_runs (agent, model, status, duration_ms)
select 'scout', 'test-model', 'error', 1 from generate_series(1, 4);
select is(agent_alert_status() ->> 'status', 'ok', 'four failed runs are under the minimum and do not alert');

-- A fifth: 5 of 5 errors.
insert into agent_runs (agent, model, status, duration_ms) values ('scout', 'test-model', 'error', 1);
select is(agent_alert_status(), '{"status": "alert", "agents": ["scout"], "window_hours": 24}'::jsonb,
  'five failed runs alert, and the answer holds a status, the agent names and the window only');

-- Envoy: 10 runs, 1 error (10%, not over) and 3 fallbacks (30%, not over).
insert into agent_runs (agent, model, status, duration_ms)
select 'envoy', 'test-model', s, 1
  from unnest(array['error', 'fallback', 'fallback', 'fallback', 'success', 'success', 'success', 'success', 'success', 'success']) s;
select is(agent_alert_status() -> 'agents', '["scout"]'::jsonb, 'exactly 10% errors and 30% fallbacks is not over the threshold');

-- One more fallback: 4 of 11.
insert into agent_runs (agent, model, status, duration_ms) values ('envoy', 'test-model', 'fallback', 1);
select is(agent_alert_status() -> 'agents', '["envoy", "scout"]'::jsonb, 'over 30% fallbacks alerts, agents in name order');

-- Runs older than the window do not count.
update agent_runs set created_at = now() - interval '25 hours';
select is(agent_alert_status() ->> 'status', 'ok', 'runs older than 24 hours are ignored');

-- Only the service role may ask.
update agent_runs set created_at = now();
select tests.logout();
select throws_ok($$ select agent_alert_status() $$, '42501', null, 'a caller with no session is refused');
select tests.login_as(:admin_id);
select throws_ok($$ select agent_alert_status() $$, '42501', null, 'a signed-in user, staff included, is refused');
reset role;
set local role service_role;
select is(agent_alert_status() ->> 'status', 'alert', 'the service role gets the status');

select * from finish();

rollback;
