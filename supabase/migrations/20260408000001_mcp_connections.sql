create table if not exists mcp_connections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  key_hash text not null,
  key_suffix text not null,
  created_at timestamptz default now(),
  last_used_at timestamptz
);

create index if not exists idx_mcp_connections_project_id on mcp_connections(project_id);
create index if not exists idx_mcp_connections_key_hash on mcp_connections(key_hash);
