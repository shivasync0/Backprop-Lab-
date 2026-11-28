-- 00007_rls_policies.sql
-- Defines least-privilege Row-Level Security policies for every table.
-- Remember: any operation without a matching permissive policy is denied by default
-- for anon/authenticated roles, while the server-only service_role bypasses RLS.

-- ============================================================================
-- 1. profiles
-- ============================================================================

-- Policy: Allow signed-in users to read their own profile row even when is_public = false,
-- so they can view private account settings, timezone, and share toggle state.
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

-- Policy: Allow anyone (authenticated or anonymous) to read a profile row ONLY when the user
-- has explicitly opted into public sharing via is_public = true (used for /card/[slug]).
create policy "profiles_select_public"
  on public.profiles
  for select
  using (is_public = true);

-- Policy: Allow signed-in users to update their own profile preferences (display_name,
-- public_slug, is_public, timezone). WITH CHECK prevents reassigning id to another user.
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Note: No client INSERT or DELETE policy on profiles; signup rows are created by the
-- on_auth_user_created trigger and deletions cascade from auth.users via server admin.

-- ============================================================================
-- 2. progress
-- ============================================================================

-- Policy: Allow signed-in users to read only their own per-formula learning state,
-- best quiz scores, and spaced-repetition timestamps.
create policy "progress_select_own"
  on public.progress
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on progress.
-- Mastery status ('read', 'practiced', 'mastered') and SM-2 dates must never be
-- trusted from the client and are written exclusively by server code with service_role.

-- ============================================================================
-- 3. events
-- ============================================================================

-- Policy: Allow signed-in users to read only their own historical events.
create policy "events_select_own"
  on public.events
  for select
  using (auth.uid() = user_id);

-- Policy: Allow signed-in users to insert ONLY their own events (auth.uid() = user_id),
-- preventing spoofing of another user's telemetry; (user_id, client_event_id) guarantees idempotency.
create policy "events_insert_own"
  on public.events
  for insert
  with check (auth.uid() = user_id);

-- Note: Intentionally NO UPDATE or DELETE policies on events; event history is append-only.

-- ============================================================================
-- 4. quiz_attempts
-- ============================================================================

-- Policy: Allow signed-in users to read only their own past quiz attempts and server-graded scores.
create policy "quiz_attempts_select_own"
  on public.quiz_attempts
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on quiz_attempts.
-- Attempts are graded and written exclusively by server code using service_role so
-- clients cannot forge passing scores or mutate immutable attempt logs.

-- ============================================================================
-- 5. streaks
-- ============================================================================

-- Policy: Allow signed-in users to read only their own streak counters and freeze balance.
create policy "streaks_select_own"
  on public.streaks
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on streaks.
-- Daily streak increments, resets, and freeze refills are written solely by server code
-- with service_role to prevent client-side streak manipulation.

-- ============================================================================
-- 6. badges
-- ============================================================================

-- Policy: Allow anyone to read the badge catalog (id, name, description) so badge
-- labels can be rendered anywhere in the UI; badge definitions are non-sensitive metadata.
create policy "badges_select_all"
  on public.badges
  for select
  using (true);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on badges; catalog entries
-- are managed solely via migrations or service_role.

-- ============================================================================
-- 7. user_badges
-- ============================================================================

-- Policy: Allow signed-in users to read only the badges they have been awarded.
create policy "user_badges_select_own"
  on public.user_badges
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO INSERT, UPDATE, or DELETE policies on user_badges.
-- Badges are awarded exclusively by trusted server code using service_role.

-- ============================================================================
-- 8. formula_votes
-- ============================================================================

-- Policy: Allow signed-in users to read only their own submitted formula topic votes.
create policy "formula_votes_select_own"
  on public.formula_votes
  for select
  using (auth.uid() = user_id);

-- Note: Intentionally NO client INSERT, UPDATE, or DELETE policies on formula_votes;
-- clients may insert directly only into events, while topic votes are validated and
-- persisted server-side via service_role.
