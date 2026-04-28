-- LLM provider configurations per project, plus optional agent-level provider override.
create table if not exists llm_providers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  provider_type text not null check (provider_type in ('openrouter', 'gemini', 'openai')),
  api_key_secret_name text not null,
  base_url text,
  is_default boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create unique index if not exists idx_llm_providers_project_name
  on llm_providers (project_id, name);

create unique index if not exists idx_llm_providers_project_default
  on llm_providers (project_id)
  where is_default = true;

alter table agents
  add column if not exists provider_id uuid;

create index if not exists idx_agents_provider_id
  on agents (provider_id);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'agents_provider_id_fkey'
  ) then
    alter table agents
      add constraint agents_provider_id_fkey
      foreign key (provider_id)
      references llm_providers(id)
      on delete set null;
  end if;
end $$;
