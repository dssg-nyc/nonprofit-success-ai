-- 0010_coach — the Learning Hub coach (#82, phase 3) is a sixth agent.
--
-- `/api/coach-review` reviews a member's pasted AI answer against a lesson's checklist
-- through the model gateway, which records one `agent_runs` row per call. Telemetry only:
-- the row holds model, status, tokens and tier, never the text (0001_core's rule for
-- agent_runs). Nothing else is stored; the coach writes no table of its own.
--
-- `approvals.agent` is unchanged: the coach never creates an approval. Its L3 tier means
-- the member reads the feedback and decides.

alter table agent_runs drop constraint agent_runs_agent_check;
alter table agent_runs add constraint agent_runs_agent_check
  check (agent in ('scout', 'architect', 'pulse', 'envoy', 'chronicle', 'coach'));
