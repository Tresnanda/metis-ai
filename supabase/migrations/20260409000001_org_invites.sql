create table org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  code text not null unique,
  created_by uuid not null,
  max_uses int default 1,
  uses int default 0,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create index idx_org_invites_code on org_invites(code);
