-- Per-run token usage and cost tracking.
-- Columns summed across all LLM_STEP trace entries for a run.
alter table agent_runs
  add column if not exists input_tokens integer,
  add column if not exists output_tokens integer,
  add column if not exists cached_input_tokens integer,
  add column if not exists cost_usd numeric(12, 8),
  add column if not exists pricing_model_version text;

-- Index to support aggregate queries like forge_get_agent_usage.
create index if not exists idx_agent_runs_agent_completed
  on agent_runs (agent_id, completed_at)
  where status = 'completed';
