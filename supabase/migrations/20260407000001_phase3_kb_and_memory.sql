-- Enable pgvector extension
create extension if not exists vector;

-- Knowledge bases (top-level container)
create table knowledge_bases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  description text,
  embedding_model text not null default 'openai/text-embedding-3-small',
  created_at timestamptz default now()
);

create index idx_knowledge_bases_project_id on knowledge_bases(project_id);
create unique index idx_knowledge_bases_name on knowledge_bases(project_id, name);

-- Source documents (parent in parent-child chunking)
create table kb_documents (
  id uuid primary key default gen_random_uuid(),
  kb_id uuid not null references knowledge_bases(id) on delete cascade,
  title text,
  source_type text not null check (source_type in ('text', 'pdf', 'url')),
  source_url text,
  raw_text text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz default now()
);

create index idx_kb_documents_kb_id on kb_documents(kb_id);

-- Chunks (children) with vector embeddings
create table kb_chunks (
  id uuid primary key default gen_random_uuid(),
  kb_id uuid not null references knowledge_bases(id) on delete cascade,
  document_id uuid not null references kb_documents(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  chunk_index int not null,
  metadata jsonb not null default '{}',
  created_at timestamptz default now()
);

create index idx_kb_chunks_kb_id on kb_chunks(kb_id);
create index idx_kb_chunks_document_id on kb_chunks(document_id);
create index on kb_chunks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Postgres function for pgvector cosine search (called via .rpc())
create or replace function search_kb_chunks(
  p_kb_id uuid,
  p_embedding vector(1536),
  p_top_k int
)
returns table (
  id uuid,
  content text,
  chunk_index int,
  metadata jsonb,
  parent_text text,
  similarity float
)
language sql
as $$
  select
    kb_chunks.id,
    kb_chunks.content,
    kb_chunks.chunk_index,
    kb_chunks.metadata,
    kb_documents.raw_text as parent_text,
    1 - (kb_chunks.embedding <=> p_embedding) as similarity
  from kb_chunks
  join kb_documents on kb_chunks.document_id = kb_documents.id
  where kb_chunks.kb_id = p_kb_id
    and kb_chunks.embedding is not null
  order by kb_chunks.embedding <=> p_embedding
  limit p_top_k;
$$;

-- Enable row level security on KB tables
alter table knowledge_bases enable row level security;
alter table kb_documents enable row level security;
alter table kb_chunks enable row level security;
