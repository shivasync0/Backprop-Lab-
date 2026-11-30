-- 00015_review_feedback.sql
-- Extends public.feedback for /review feedback, rating (1-5), formula context,
-- source tracking, viewport bucket, and admin handled_at flag.
-- Preserves existing RLS: clients can insert only; only service_role can select/update/delete.

alter table public.feedback
  add column if not exists rating smallint check (rating is null or (rating between 1 and 5)),
  add column if not exists formula_id text check (formula_id is null or char_length(formula_id) <= 120),
  add column if not exists source text not null default 'feedback_page'
    check (source in ('feedback_page', 'review_page', 'review_complete')),
  add column if not exists app_version text check (app_version is null or char_length(app_version) <= 40),
  add column if not exists viewport_bucket text
    check (viewport_bucket is null or viewport_bucket in ('mobile', 'tablet', 'desktop')),
  add column if not exists handled_at timestamptz;

alter table public.feedback
  drop constraint if exists feedback_category_check;

alter table public.feedback
  add constraint feedback_category_check
    check (category in ('bug', 'idea', 'confusing', 'content', 'praise', 'feature', 'other'));

alter table public.feedback
  drop constraint if exists feedback_message_check;

alter table public.feedback
  alter column message set default '';

alter table public.feedback
  add constraint feedback_message_or_rating_check
    check (
      (rating is not null and char_length(trim(coalesce(message, ''))) <= 2000)
      or char_length(trim(coalesce(message, ''))) between 5 and 2000
    );

create index if not exists feedback_source_created_at_idx
  on public.feedback (source, created_at desc);
