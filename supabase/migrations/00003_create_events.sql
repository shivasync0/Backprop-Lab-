-- 00003_create_events.sql
-- Append-only learning & telemetry event log with idempotency per (user_id, client_event_id).

create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  formula_id text,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  client_event_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  constraint events_user_client_event_unique unique (user_id, client_event_id)
);

-- Index for per-user timeline and daily-active/streak queries.
create index events_user_id_created_at_idx
  on public.events (user_id, created_at);

-- Index for formula-level analytics aggregation by event type.
create index events_formula_id_type_idx
  on public.events (formula_id, type);

-- Enable Row-Level Security immediately upon table creation.
alter table public.events enable row level security;
