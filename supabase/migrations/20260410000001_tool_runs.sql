-- Direct tool invocations — separate from agent_runs
create table tool_runs (
  id            uuid primary key default gen_random_uuid(),
  tool_id       uuid not null references tools(id) on delete cascade,
  project_id    uuid not null references projects(id) on delete cascade,
  status        text not null check (status in ('running', 'completed', 'failed')),
  input         jsonb,
  output        jsonb,
  trace         jsonb,
  error         text,
  triggered_by  text not null check (triggered_by in ('mcp', 'api', 'ui')),
  started_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create index idx_tool_runs_tool    on tool_runs(tool_id);
create index idx_tool_runs_project on tool_runs(project_id);
create index idx_tool_runs_started on tool_runs(started_at desc);
