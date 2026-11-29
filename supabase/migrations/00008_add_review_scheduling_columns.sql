-- 00008_add_review_scheduling_columns.sql
-- Adds fixed-interval spaced repetition columns ([1, 3, 7, 21] days) and
-- decayed state tracking to public.progress.

alter table public.progress
  add column if not exists review_interval_days int not null default 1
    check (review_interval_days in (1, 3, 7, 21)),
  add column if not exists is_decayed boolean not null default false,
  add column if not exists review_count int not null default 0
    check (review_count >= 0);
