-- 0020_agent_alert — one question a scheduled check can ask without a secret: is any agent
-- failing or falling back too often right now? (#137, roadmap D44)
--
-- agent_run_metrics (0006_views) is security_invoker, so only a staff session sees it and a
-- scheduled check has none. This function answers with a status and the names of the agents
-- over a threshold, and nothing else: no counts, no rates, no organization.
--
-- service_role only. anon executes no public function (core.test.sql), and that stays true:
-- the caller is the recorder's service-role client, behind /api/keepalive and its cron
-- secret.
--
-- Thresholds are fixed here, not arguments, so they are reviewed like any other rule. They are a
-- starting proposal (docs/operations.md §2); change them in a new migration once the pilot
-- has a week of data.
--
--   window      the last 24 hours of agent_runs
--   min runs    5 per agent, so one failed call out of two is not an alert
--   error rate  over 10%
--   fallbacks   over 30%

create function agent_alert_status() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with recent as (
    select agent,
           count(*)                                   as runs,
           count(*) filter (where status = 'error')    as errors,
           count(*) filter (where status = 'fallback') as fallbacks
      from public.agent_runs
     where created_at >= now() - interval '24 hours'
     group by agent
  ),
  over_threshold as (
    select agent
      from recent
     where runs >= 5
       and (errors::numeric / runs > 0.10 or fallbacks::numeric / runs > 0.30)
  )
  select jsonb_build_object(
           'status', case when exists (select 1 from over_threshold) then 'alert' else 'ok' end,
           'agents', coalesce((select jsonb_agg(agent order by agent) from over_threshold), '[]'::jsonb),
           'window_hours', 24);
$$;

revoke all on function agent_alert_status() from public, anon, authenticated;
grant execute on function agent_alert_status() to service_role;

comment on function agent_alert_status() is
  'Status only: {"status": "ok"|"alert", "agents": [names over threshold], "window_hours": 24}. Over the last 24 hours, an agent with at least 5 runs and more than 10% errors or 30% fallbacks. No counts or rates are returned. service_role only; read by /api/keepalive for .github/workflows/agent-alert.yml.';
