-- Multi-tenancy layer
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  api_key_hash text not null unique,
  created_at timestamptz default now()
);

create table project_secrets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  value_encrypted text not null,
  created_at timestamptz default now(),
  unique(project_id, name)
);

create table agents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  instructions text not null default '',
  params_schema jsonb not null default '{}',
  model text not null default 'anthropic/claude-sonnet-4-6',
  temperature numeric not null default 0,
  max_iterations int not null default 20,
  action_behaviour text not null default 'always-ask'
    check (action_behaviour in ('always-ask', 'never-ask')),
  output_schema jsonb,
  memory_config jsonb not null default '{"recent_window": 20, "summary_threshold": 50, "summary_model": "anthropic/claude-haiku-4-5", "kb_retrieval_enabled": false}',
  published boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table tools (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  description text not null default '',
  input_schema jsonb not null default '{}',
  output_schema jsonb not null default '{}',
  steps jsonb not null default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table agent_tools (
  agent_id uuid not null references agents(id) on delete cascade,
  tool_id uuid not null references tools(id) on delete cascade,
  auto_execute boolean not null default false,
  default_params jsonb not null default '{}',
  execution_order int not null default 0,
  primary key (agent_id, tool_id)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  agent_id uuid not null references agents(id) on delete cascade,
  conversation_id text not null unique,
  created_at timestamptz default now(),
  last_active_at timestamptz default now()
);

create index idx_conversations_conversation_id on conversations(conversation_id);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id text not null references conversations(conversation_id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz default now()
);

create index idx_messages_conversation_created on messages(conversation_id, created_at desc);

create table conversation_summaries (
  id uuid primary key default gen_random_uuid(),
  conversation_id text not null references conversations(conversation_id) on delete cascade,
  summary text not null,
  covers_up_to_message_id uuid references messages(id),
  created_at timestamptz default now()
);

create table agent_runs (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references agents(id) on delete cascade,
  conversation_id text,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'completed', 'failed')),
  input jsonb,
  output jsonb,
  trace jsonb not null default '[]',
  started_at timestamptz default now(),
  completed_at timestamptz
);

create index idx_agent_runs_agent_id on agent_runs(agent_id, started_at desc);

create table import_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  source text not null default 'relevance_ai',
  status text not null default 'pending',
  result jsonb,
  created_at timestamptz default now()
);

insert into organizations (id, name)
  values ('00000000-0000-0000-0000-000000000001', 'BeMe');

insert into projects (id, org_id, name, api_key_hash)
  values (
    '36f83b33-cc36-4fcb-8ced-9bb93ca78397',
    '00000000-0000-0000-0000-000000000001',
    'BeMe Production',
    'PLACEHOLDER_REPLACE_WITH_SHA256_OF_YOUR_FORGE_API_KEY'
  );
