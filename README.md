# Backprop Lab

> Interactive ML & RL math reference for engineers. Read the equation, run the NumPy snippet in-browser, and pass the server-graded check.

Every formula includes a KaTeX equation, two-sentence plain explanation, where-a-model-uses-it line, worked numeric example, runnable NumPy snippet (under 15 lines in a sandboxed Pyodide Web Worker), verifiable arXiv paper citations, and a 3-question server-graded mastery check. Progress feeds an SM-2 spaced-repetition queue, timezone-aware streaks, sticker badges, opt-in public profiles, and an admin analytics dashboard.

---

## Stack

| Layer           | Choice                                                          |
| :-------------- | :-------------------------------------------------------------- |
| Framework       | Next.js 14 App Router + TypeScript (strict)                     |
| Styling         | Tailwind CSS (neo-brutalist system in [STYLE.md](./STYLE.md))   |
| Content         | MDX + `remark-math` + `rehype-katex`                            |
| Database & Auth | Supabase (Postgres + Auth + RLS)                                |
| Code Execution  | Pyodide (NumPy) inside an isolated Web Worker                   |
| Charts          | Recharts (`/admin`)                                             |
| Tests & Audits  | Vitest, Playwright, Lighthouse CI, `scripts/verify-snippets.py` |
| Hosting         | Vercel                                                          |

---

## Local Development

```bash
# 1. Install dependencies
pnpm install

# 2. Copy environment template and fill in Supabase keys
cp .env.example .env.local

# 3. Validate MDX content & generate src/lib/generated/*
pnpm validate-content

# 4. Run the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

| Command                             | Description                                                            |
| :---------------------------------- | :--------------------------------------------------------------------- |
| `pnpm dev`                          | Start Next.js dev server                                               |
| `pnpm build`                        | Validate content and create production build                           |
| `pnpm start`                        | Serve production build                                                 |
| `pnpm typecheck`                    | Run strict TypeScript check (`tsc --noEmit`)                           |
| `pnpm lint`                         | Run ESLint                                                             |
| `pnpm format` / `pnpm format:check` | Format or verify Prettier formatting                                   |
| `pnpm validate-content`             | Validate MDX schemas and emit curriculum indexes                       |
| `python scripts/verify-snippets.py` | Execute every Python snippet in `content/formulas/` with a 10s timeout |
| `pnpm test`                         | Run Vitest unit & security test suites                                 |
| `pnpm test:e2e`                     | Run Playwright end-to-end tests (desktop + 360px mobile)               |
| `pnpm lhci`                         | Run Lighthouse CI mobile performance & accessibility audit             |

---

## Supabase Migration Workflow

All database tables, triggers, RLS policies, views, and RPC functions live as ordered SQL files in [`supabase/migrations/`](./supabase/migrations):

1. `00001_create_profiles_and_signup_trigger.sql` — `profiles` table + `handle_new_user()` trigger
2. `00002_create_progress.sql` — `progress_status` enum + `progress` table
3. `00003_create_events.sql` — append-only `events` table + idempotency key
4. `00004_create_quiz_attempts.sql` — server-recorded `quiz_attempts`
5. `00005_create_streaks.sql` — `streaks` table with `freezes_available`
6. `00006_create_badges_and_votes.sql` — `badges`, `user_badges`, `formula_votes`
7. `00007_rls_policies.sql` — row-level security policies
8. `00008_add_review_scheduling_columns.sql` — SM-2 review interval columns
9. `00009_seed_badges.sql` — canonical badge seed rows
10. `00010_admin_analytics.sql` — `/admin` SQL views and RPCs
11. `00011_opt_in_leaderboard.sql` — `leaderboard_opt_in` + `get_opt_in_leaderboard()`
12. `00012_security_hardening.sql` — column privilege revokes & event constraints
13. `00013_create_feedback.sql` — admin-only readable `public.feedback` table

### Applying migrations to a live Supabase project

```bash
# 1. Authenticate and link to your remote Supabase project
npx supabase login
npx supabase link --project-ref <your-project-ref>

# 2. Push all pending migrations in order
npx supabase db push

# 3. Verify remote schema matches local migrations
npx supabase db diff --linked
```

### Resetting a local Supabase stack

```bash
npx supabase start
npx supabase db reset
```

---

## Vercel Environment Variables

Configure these in **Vercel Project → Settings → Environment Variables**:

| Variable                        | Scope                                  | Required | Purpose                                                                                                                    |
| :------------------------------ | :------------------------------------- | :------: | :------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Client & Server                        |   Yes    | Supabase project API URL                                                                                                   |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & Server                        |   Yes    | Public anon key (enforces RLS)                                                                                             |
| `SUPABASE_SERVICE_ROLE_KEY`     | **Server-only** (never `NEXT_PUBLIC_`) |   Yes    | Used only in Route Handlers/Server Actions for grading, streaks, `/admin`, account deletion, and reading `public.feedback` |
| `ADMIN_EMAILS`                  | **Server-only**                        |   Yes    | Comma-separated allowlist of admin emails permitted on `/admin` and `/api/admin/*`                                         |
| `NEXT_PUBLIC_SITE_URL`          | Client & Server                        |   Yes    | Canonical production URL (e.g. `https://backproplab.com`) for OAuth redirects and Open Graph metadata                      |

> Keep `SUPABASE_SERVICE_ROLE_KEY` unchecked for browser exposure and never prefix it with `NEXT_PUBLIC_`. `tests/security-audit.test.ts` fails CI if `SUPABASE_SERVICE_ROLE_KEY` or `supabaseAdmin` appears in client components, hooks, or the Pyodide Web Worker.

---

## Production Checklist

- [ ] **OAuth Redirect URLs**:
  - In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to `https://<your-domain>` and add `https://<your-domain>/auth/callback` (plus `http://localhost:3000/auth/callback` for dev) to **Redirect URLs**.
  - In **GitHub OAuth App** and **Google Cloud OAuth** settings, set the callback URL to `https://<your-project-ref>.supabase.co/auth/v1/callback`.
  - Enable **Anonymous Sign-Ins** in Supabase Auth settings so first-time visitors can save session progress immediately.
- [ ] **RLS Enabled on Every Table**:
  - Confirm `relrowsecurity = true` in Supabase Dashboard for `profiles`, `progress`, `events`, `quiz_attempts`, `streaks`, `badges`, `user_badges`, `formula_votes`, and `feedback`.
  - Confirm `public.feedback` has **zero** `SELECT` policies for `anon`/`authenticated` (only `SUPABASE_SERVICE_ROLE_KEY` / `/api/admin/feedback` can read messages).
- [ ] **Service Role Key Server-Only**:
  - Verify `SUPABASE_SERVICE_ROLE_KEY` is set only in Vercel server environments (Preview/Production) and passes `pnpm test` (`tests/security-audit.test.ts`).
- [ ] **Error Monitoring**:
  - Attach a Vercel Log Drain (or Sentry Next.js SDK) to monitor `5xx` responses on `/api/quiz/submit`, `/api/events`, `/api/reviews/*`, `/api/feedback`, and `/api/admin/*`.
- [ ] **Daily Database Backups**:
  - Enable Supabase **Daily Backups** (or Point-in-Time Recovery on Supabase Pro) and verify restore drills before launch; for Free tier projects, schedule a daily `pg_dump` GitHub Action to encrypted object storage.
- [ ] **Pre-Deploy Gates**:
  - Run `pnpm validate-content`, `python scripts/verify-snippets.py`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, and `pnpm lhci`.
