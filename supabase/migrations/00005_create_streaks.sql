-- 00005_create_streaks.sql
-- Tracks daily study streaks and streak-freeze balance per user.
-- Written exclusively by server code using service_role.

create table public.streaks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current int not null default 0 check (current >= 0),
  longest int not null default 0 check (longest >= 0),
  last_active_date date,
  freezes_available int not null default 1 check (freezes_available >= 0),
  freeze_refilled_on date
);

-- Enable Row-Level Security immediately upon table creation.
alter table public.streaks enable row level security;
