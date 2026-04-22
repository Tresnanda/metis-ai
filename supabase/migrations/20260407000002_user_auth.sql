-- supabase/migrations/20260407000002_user_auth.sql

-- Link Supabase auth users to organizations
create table if not exists org_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member'
    check (role in ('owner', 'admin', 'member')),
  created_at timestamptz default now(),
  unique(org_id, user_id)
);

create index if not exists idx_org_members_user_id on org_members(user_id);
create index if not exists idx_org_members_org_id on org_members(org_id);
