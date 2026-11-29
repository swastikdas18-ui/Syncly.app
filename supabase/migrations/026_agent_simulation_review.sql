-- Syncly DevHub: review-first AI agent conversation simulations.
-- Simulation actors are intentionally NOT inserted into auth.users, profiles,
-- memberships, presence, or the production messages table.

create table if not exists public.agent_simulation_batches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete set null,
  name text not null,
  scenario text not null,
  mode text not null default 'one_time' check (mode = 'one_time'),
  status text not null default 'review' check (status in ('review', 'published', 'cancelled')),
  persona_count integer not null check (persona_count between 1 and 12),
  message_count integer not null check (message_count between 1 and 200),
  review_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.agent_simulation_messages (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.agent_simulation_batches(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  channel_id text not null,
  sequence integer not null check (sequence > 0),
  agent_key text not null,
  agent_name text not null,
  agent_role text not null,
  content text not null check (length(trim(content)) between 1 and 2000),
  is_simulated boolean not null default true check (is_simulated = true),
  created_at timestamptz not null default now(),
  unique (batch_id, sequence)
);

create index if not exists idx_agent_simulation_batches_tenant_created
  on public.agent_simulation_batches (tenant_id, created_at desc);
create index if not exists idx_agent_simulation_messages_tenant_channel_created
  on public.agent_simulation_messages (tenant_id, channel_id, created_at);
create index if not exists idx_agent_simulation_messages_batch_sequence
  on public.agent_simulation_messages (batch_id, sequence);

alter table public.agent_simulation_batches enable row level security;
alter table public.agent_simulation_messages enable row level security;
revoke all on table public.agent_simulation_batches from anon, authenticated;
revoke all on table public.agent_simulation_messages from anon, authenticated;
grant all on table public.agent_simulation_batches to service_role;
grant all on table public.agent_simulation_messages to service_role;
