# CLAUDE.md — Backprop Lab

> **This file is the single source of truth for Backprop Lab.**
> Read it fully before writing any code. It governs architecture, security rules,
> UX constraints, folder layout, and the definition of done for every feature.
> Application-level design tokens and visual rules live in `STYLE.md` (forthcoming).

---

## 1. Project Identity

| Field                   | Value                                                                                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **App name**            | Backprop Lab                                                                                                                                                                                                                       |
| **Tagline**             | Interactive math reference for engineers building LLMs and RL agents                                                                                                                                                               |
| **Target user**         | ML engineers and researchers who need a fast, trustworthy formula reference with built-in learning tracking                                                                                                                        |
| **Core differentiator** | Per-user learning state (read → practiced → mastered) with spaced-repetition scheduling, streaks, a roadmap dashboard, a shareable progress card, and an owner analytics view — all while mastery is never trusted from the client |

---

## 2. Tech Stack (locked — do not substitute)

| Layer           | Choice                               | Notes                                                                     |
| --------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| Framework       | Next.js 14+ App Router               | TypeScript strict mode (`"strict": true` in tsconfig); no `any`           |
| Styling         | Tailwind CSS                         | Config extended in `STYLE.md`; no Shadcn, no Radix unless specified       |
| Content         | MDX                                  | Formula pages authored in `.mdx`; frontmatter carries metadata            |
| Math rendering  | KaTeX                                | Server-side render via `rehype-katex`; no MathJax                         |
| Backend / DB    | Supabase (Postgres + Auth + Storage) | Row-level security **on every table** (non-negotiable)                    |
| Code execution  | Pyodide in a dedicated Web Worker    | Never run Pyodide on the main thread                                      |
| Charts          | Recharts                             | Used in dashboard and analytics only                                      |
| Unit tests      | Vitest                               | co-located `*.test.ts(x)` files                                           |
| E2E tests       | Playwright                           | Tests in `e2e/` at repo root                                              |
| Deployment      | Vercel                               | Edge runtime for public routes; Node runtime for auth-touching API routes |
| Package manager | pnpm                                 | Workspace root `pnpm-workspace.yaml` if monorepo grows                    |

---

## 3. Absolute Security Rules

These rules are **hard constraints**. Any PR that violates them is blocked.

### 3.1 Mastery is server-only

- Mastery state (`mastery` column) is written **only** by a Next.js Route Handler or Supabase Edge Function that grades the quiz server-side.
- The client sends quiz answers; the server grades and writes. The client never sends `{ mastery: true }` and no client-readable API accepts it.
- The quiz grading function lives in `src/lib/server/gradeQuiz.ts` (server-only module, import guarded with `import 'server-only'`).

### 3.2 Row-Level Security everywhere

- Every Supabase table has RLS **enabled** before any row is inserted.
- Policies follow least-privilege: users read and write only their own rows.
- The `analytics_*` tables are readable only by the owner role (checked via `auth.jwt() ->> 'role' = 'owner'`).
- Migration files include `ALTER TABLE … ENABLE ROW LEVEL SECURITY;` and policy definitions.

### 3.3 No client-trusted state mutations

- `progress`, `streaks`, `review_queue` — no row is inserted or updated via a client-side Supabase call that bypasses a server action or route handler for writes that change learning state.
- Reading current state client-side (for display) is fine via the anon key with RLS.

### 3.4 No third-party trackers

- No Google Analytics, Mixpanel, Segment, Hotjar, Facebook Pixel, or any equivalent script.
- Owner analytics are first-party only, built on Supabase data.
- No third-party fonts loaded from external CDNs (self-host Inter or whichever typeface is chosen in `STYLE.md`).

### 3.5 Auth surface

- Supabase Auth with magic-link email and optional OAuth (GitHub). No passwords stored.
- JWT is validated server-side on every state-mutating route handler.
- `middleware.ts` protects `/dashboard`, `/review`, `/analytics`, and `/card/[userId]` (edit mode).

---

## 4. UX Constraints (non-negotiable)

| Constraint                        | Requirement                                                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Mobile-first**                  | Base breakpoint is 360 px wide; every layout is designed at 360 px first                                                      |
| **WCAG AA**                       | Colour contrast ≥ 4.5:1 for normal text, ≥ 3:1 for large text; focus rings visible; skip-to-content link at top of every page |
| **Lighthouse mobile performance** | Score ≥ 90 on every page (measured with `pnpm lighthouse` in CI)                                                              |
| **No soft shadows**               | `box-shadow` with blur > 0 is banned; use hard offset shadows only (details in `STYLE.md`)                                    |
| **No gradients**                  | `background-image: linear-gradient(…)` and `radial-gradient(…)` are banned in component code                                  |
| **No rounded corners**            | `border-radius` > 0 is banned; use `rounded-none` explicitly                                                                  |
| **Neo-brutalist design**          | Full token set and component rules in `STYLE.md`                                                                              |

---

## 5. Formula Content Model

Every formula is a single `.mdx` file. Its frontmatter defines the structured metadata; the MDX body provides prose and components.

### 5.1 Frontmatter schema

```yaml
---
id: 'softmax' # kebab-case unique identifier
title: 'Softmax Function'
category: 'llm' # "llm" | "rl" | "shared"
subcategory: 'attention' # free string, used for roadmap grouping
difficulty: 2 # 1 (intro) – 5 (research)
tags: ['probability', 'attention', 'normalization']
sourcePaper:
  title: 'Attention Is All You Need'
  url: 'https://arxiv.org/abs/1706.03762'
  year: 2017
  authors: ['Vaswani et al.']
prerequisites: ['exp-function', 'log-sum-exp'] # ids of formulas to do first
---
```

### 5.2 Required MDX sections (in order)

Each formula page **must** contain these components, in this order:

1. **`<FormulaEquation />`** — renders the KaTeX block; accepts a `latex` prop.
2. **`<PlainExplanation />`** — 2–4 sentences in plain English. No jargon without definition.
3. **`<ModelUsage />`** — single sentence: "A model uses this when …"
4. **`<WorkedExample />`** — step-by-step numeric example with concrete numbers shown in KaTeX.
5. **`<NumpySnippet />`** — fenced code block sent to the Pyodide worker; includes expected output as a comment.
6. **`<SourcePaper />`** — rendered from frontmatter; shows authors, year, link.
7. **`<MasteryCheck />`** — exactly 3 questions (MCQ or fill-in-the-blank), graded server-side.

### 5.3 Content directory layout

```
content/
  formulas/
    llm/
      softmax.mdx
      cross-entropy-loss.mdx
      scaled-dot-product-attention.mdx
      layer-norm.mdx
      positional-encoding.mdx
      …
    rl/
      bellman-equation.mdx
      td-error.mdx
      policy-gradient.mdx
      …
    shared/
      kl-divergence.mdx
      …
```

---

## 6. Database Schema

> All migrations live in `supabase/migrations/`. Every `CREATE TABLE` is immediately followed by `ALTER TABLE … ENABLE ROW LEVEL SECURITY;`.

### 6.1 Tables

#### `profiles`

| Column       | Type          | Notes                                 |
| ------------ | ------------- | ------------------------------------- |
| `id`         | `uuid`        | PK, FK → `auth.users.id`              |
| `username`   | `text`        | unique, nullable (set on first visit) |
| `created_at` | `timestamptz` | default now()                         |

RLS: `SELECT` where `auth.uid() = id`; `UPDATE` where `auth.uid() = id`.

#### `formula_progress`

| Column       | Type          | Notes                                     |
| ------------ | ------------- | ----------------------------------------- |
| `id`         | `uuid`        | PK                                        |
| `user_id`    | `uuid`        | FK → `profiles.id`                        |
| `formula_id` | `text`        | matches frontmatter `id`                  |
| `state`      | `text`        | `'read'` \| `'practiced'` \| `'mastered'` |
| `updated_at` | `timestamptz` |                                           |

RLS: all operations where `auth.uid() = user_id`.
Unique constraint: `(user_id, formula_id)`.

#### `quiz_attempts`

| Column         | Type          | Notes                           |
| -------------- | ------------- | ------------------------------- |
| `id`           | `uuid`        | PK                              |
| `user_id`      | `uuid`        | FK → `profiles.id`              |
| `formula_id`   | `text`        |                                 |
| `answers`      | `jsonb`       | raw submitted answers           |
| `score`        | `int2`        | 0–3, written by server          |
| `passed`       | `bool`        | `score >= 2`, written by server |
| `attempted_at` | `timestamptz` |                                 |

RLS: `INSERT` where `auth.uid() = user_id`; `SELECT` where `auth.uid() = user_id`.
No `UPDATE` or `DELETE` policy (attempts are immutable).

#### `review_queue`

| Column          | Type          | Notes                      |
| --------------- | ------------- | -------------------------- |
| `id`            | `uuid`        | PK                         |
| `user_id`       | `uuid`        | FK → `profiles.id`         |
| `formula_id`    | `text`        |                            |
| `due_at`        | `timestamptz` | computed by SM-2 on server |
| `interval_days` | `int2`        | current SM-2 interval      |
| `ease_factor`   | `float4`      | SM-2 ease, default 2.5     |
| `repetitions`   | `int2`        |                            |

RLS: all operations where `auth.uid() = user_id`.

#### `streaks`

| Column               | Type   | Notes                  |
| -------------------- | ------ | ---------------------- |
| `user_id`            | `uuid` | PK, FK → `profiles.id` |
| `current_streak`     | `int4` | days                   |
| `longest_streak`     | `int4` | days                   |
| `last_activity_date` | `date` |                        |

RLS: `SELECT/UPDATE` where `auth.uid() = user_id`.

#### `analytics_daily_active` _(owner-only)_

| Column           | Type   | Notes                         |
| ---------------- | ------ | ----------------------------- |
| `date`           | `date` | PK                            |
| `dau`            | `int4` | distinct users with any event |
| `formula_views`  | `int4` |                               |
| `quiz_attempts`  | `int4` |                               |
| `mastery_grants` | `int4` |                               |

RLS: `SELECT` where `auth.jwt() ->> 'role' = 'owner'`.
Populated by a nightly Supabase scheduled function.

#### `analytics_formula_stats` _(owner-only)_

| Column         | Type          | Notes |
| -------------- | ------------- | ----- |
| `formula_id`   | `text`        | PK    |
| `total_views`  | `int4`        |       |
| `avg_score`    | `float4`      |       |
| `mastery_rate` | `float4`      |       |
| `updated_at`   | `timestamptz` |       |

RLS: same as `analytics_daily_active`.

---

## 7. Spaced Repetition Algorithm

- Use **SM-2** (SuperMemo 2). Implementation lives in `src/lib/server/sm2.ts` (server-only).
- Input: previous `ease_factor`, `interval_days`, `repetitions`, and a quality score `q` (0–5) derived from quiz `score` (0 → q=0, 1 → q=2, 2 → q=4, 3 → q=5).
- Output: next `interval_days`, updated `ease_factor`, `due_at` timestamp.
- If `q < 3`, reset `repetitions` to 0 and `interval_days` to 1 (re-learn).
- The Route Handler `/api/quiz/submit` calls `sm2()` and writes `review_queue` atomically with the `quiz_attempts` insert inside a Postgres transaction (via `supabase.rpc('submit_quiz', …)`).

---

## 8. Feature List and Definition of Done

### F-01 — Formula Page

**What it is:** A statically generated page at `/formula/[id]` rendering all 7 MDX sections.

**Definition of Done:**

- [ ] Page is statically generated at build time (`generateStaticParams` from MDX files).
- [ ] KaTeX renders without layout shift (font preloaded).
- [ ] `PlainExplanation`, `WorkedExample`, `ModelUsage` visible without JS.
- [ ] `NumpySnippet` sends code to Pyodide worker; shows a spinner until result arrives; shows error boundary if Pyodide fails.
- [ ] `MasteryCheck` renders 3 questions; submit button POST to `/api/quiz/submit`; result displayed inline.
- [ ] "Mark as read" sets `state = 'read'` via server action (requires login; prompts auth modal if logged out).
- [ ] All 7 sections present on every formula page or build fails (lint rule).
- [ ] Lighthouse mobile ≥ 90.
- [ ] No `border-radius`, no gradient, no soft shadow in component markup.
- [ ] Vitest: unit tests for `NumpySnippet` worker messaging, `MasteryCheck` submission handler.
- [ ] Playwright: E2E test navigates to `/formula/softmax`, submits quiz, asserts score displayed.

---

### F-02 — Formula Index / Browse

**What it is:** `/formulas` lists all formulas grouped by category and subcategory with filter and search.

**Definition of Done:**

- [ ] Server component; no client JS required to see the list.
- [ ] Filter by `category` (LLM / RL / Shared) and `difficulty` (1–5); URL params persist filters.
- [ ] Full-text search over `title` and `tags` (client-side filter on static data, no DB call).
- [ ] Each card shows: title, category badge, difficulty indicator, and user's current state (read/practiced/mastered) if logged in.
- [ ] User state loaded via a single Supabase query, not N+1 per formula.
- [ ] Keyboard navigable; each card is a focusable `<a>`.
- [ ] Vitest: filter logic unit tests.

---

### F-03 — Pyodide Web Worker

**What it is:** A worker that loads Pyodide once and re-uses it for all snippet executions.

**Definition of Done:**

- [ ] Worker file at `src/workers/pyodide.worker.ts`; loaded with `new Worker(new URL(…), { type: 'module' })`.
- [ ] Main thread communicates via `postMessage`; messages typed with a discriminated union.
- [ ] Worker initialises Pyodide on first message, then processes queue; subsequent calls do not re-initialise.
- [ ] Stdout captured and returned; stderr returned as `{ error: string }`.
- [ ] 10-second execution timeout per snippet enforced inside the worker.
- [ ] No network calls from within the worker (Pyodide loaded from bundled assets or CDN allowlist only).
- [ ] Vitest (happy-dom): mock worker; test message protocol.

---

### F-04 — Learning State Tracking

**What it is:** Server actions that transition a formula's state through `read → practiced → mastered`.

**Definition of Done:**

- [ ] State machine: `read` set when user scrolls past the last section or clicks "Mark as read". `practiced` set after first quiz attempt (any score). `mastered` set **only** by the server when `quiz_attempts.passed = true` on a fresh attempt.
- [ ] Server action `markRead(formulaId)` upserts `formula_progress` with `state = 'read'`; protected by `import 'server-only'`.
- [ ] Route Handler `POST /api/quiz/submit` grades quiz, sets `practiced`/`mastered`, updates SM-2, writes streak — all in one RPC call.
- [ ] Client receives `{ newState, score, nextReview }` from the route handler.
- [ ] No direct Supabase client write of `mastery` from the browser.
- [ ] Vitest: unit tests for state transitions, RPC payload shape.

---

### F-05 — Spaced Repetition Review Queue

**What it is:** `/review` shows formulas due for review today, ordered by `due_at`.

**Definition of Done:**

- [ ] Protected route (redirect to login if unauthenticated).
- [ ] Shows count of due items in nav badge.
- [ ] Each review card shows the formula title and equation; user answers the 3-question quiz inline.
- [ ] On submit, SM-2 updated server-side; card removed from today's queue optimistically.
- [ ] Empty state: "You're all caught up" message with link to browse.
- [ ] Playwright: E2E test: answer a quiz → card disappears → SM-2 interval updated in DB.

---

### F-06 — Streak System

**What it is:** A daily streak counter incremented whenever a user completes any quiz on a calendar day.

**Definition of Done:**

- [ ] `streaks` row created for user on first quiz attempt.
- [ ] On each quiz submit, server checks `last_activity_date`; if it equals yesterday, increments `current_streak`; if it equals today, no change; otherwise resets to 1.
- [ ] `longest_streak` updated if `current_streak` exceeds it.
- [ ] Streak badge shown in nav and dashboard.
- [ ] All logic in the same `submit_quiz` RPC (single transaction).
- [ ] Vitest: unit tests for streak increment, reset, same-day idempotency.

---

### F-07 — Roadmap Dashboard

**What it is:** `/dashboard` shows the user's overall progress, roadmap by subcategory, and upcoming reviews.

**Definition of Done:**

- [ ] Protected route.
- [ ] Roadmap section: each subcategory shown as a row with a progress bar (count mastered / total).
- [ ] Progress bar is a plain `<div>` with inline width; no library. No rounded corners.
- [ ] "Next up" section: 3 recommended formulas (prerequisites not yet read, lowest difficulty first).
- [ ] "Due for review" section: formulas where `due_at <= now()`, max 5 shown with link to `/review`.
- [ ] Streak widget: current streak, longest streak.
- [ ] Charts (Recharts): line chart of mastered formulas per week; bar chart of quiz score distribution.
- [ ] All data fetched in a single server component with parallel `Promise.all` Supabase queries.
- [ ] Vitest: test recommendation logic (prerequisites filter).
- [ ] Playwright: authenticated user visits `/dashboard`; asserts roadmap rows and streak widget visible.

---

### F-08 — Shareable Progress Card

**What it is:** `/card/[userId]` — a public, read-only page showing a user's progress snapshot.

**Definition of Done:**

- [ ] Public (no auth required to view).
- [ ] Shows: username, current streak, count of mastered / practiced / read formulas, top 3 mastered formulas.
- [ ] Data fetched from public-safe view `public_progress_summary` (Postgres view, RLS ensures only public data surfaces).
- [ ] User must opt-in to sharing (a boolean `is_public` on `profiles`); if `is_public = false`, page returns 404.
- [ ] "Share" button on `/dashboard` copies URL to clipboard.
- [ ] Card is an `<article>` suitable for `og:image` generation via `@vercel/og` (the OG image endpoint at `/api/og/card/[userId]` renders a static-looking card using the same data).
- [ ] Playwright: visit `/card/[userId]` for a public user; assert mastery count displayed.

---

### F-09 — Owner Analytics Dashboard

**What it is:** `/analytics` — visible only to the site owner role.

**Definition of Done:**

- [ ] Route protected by `middleware.ts` checking JWT `role = 'owner'`; returns 403 otherwise.
- [ ] Shows: DAU (last 30 days) line chart; top 10 most-viewed formulas table; top 10 lowest mastery-rate formulas; total registered users; total quiz attempts today.
- [ ] Data read from `analytics_daily_active` and `analytics_formula_stats` tables (owner-only RLS).
- [ ] Nightly Supabase scheduled function (`supabase/functions/refresh-analytics/index.ts`) aggregates data into these tables.
- [ ] No raw user PII exposed (counts only).
- [ ] Vitest: test aggregation logic in the Edge Function.

---

### F-10 — Authentication Flow

**What it is:** Magic-link email auth + optional GitHub OAuth via Supabase Auth.

**Definition of Done:**

- [ ] Auth modal (not full-page redirect) on any action requiring login.
- [ ] After magic-link click, user redirected back to the page they were on (`redirectTo` parameter).
- [ ] On first sign-in, `profiles` row created via Supabase trigger (`handle_new_user` function in migration).
- [ ] Sign-out clears all local state and redirects to `/`.
- [ ] `middleware.ts` refreshes session on every request (Supabase SSR helpers).
- [ ] Playwright: full magic-link flow tested with Supabase local emulator.

---

### F-11 — MDX Content Pipeline

**What it is:** The build pipeline that processes `.mdx` files into typed formula pages.

**Definition of Done:**

- [ ] `next.config.ts` configures `@next/mdx` with `rehype-katex`, `remark-math`, and `rehype-pretty-code`.
- [ ] A `scripts/validate-content.ts` script (run in CI) checks every `.mdx` file has all required frontmatter fields and all 7 required components. Build fails if any file is invalid.
- [ ] TypeScript type `FormulaFrontmatter` defined in `src/types/formula.ts`; frontmatter parsed with `zod` schema.
- [ ] `generateStaticParams` reads all MDX files at build time.
- [ ] Vitest: test Zod schema validation for valid and invalid frontmatter.

---

### F-12 — CI / CD Pipeline

**What it is:** GitHub Actions workflow that gates every PR and deploys main to Vercel.

**Definition of Done:**

- [ ] `typecheck` job: `tsc --noEmit` — must pass.
- [ ] `lint` job: ESLint with `@typescript-eslint` and a custom rule banning `border-radius`, `box-shadow` with blur, and `gradient` in JSX className strings (regex lint rule).
- [ ] `test:unit` job: `vitest run` — all tests pass.
- [ ] `validate-content` job: `tsx scripts/validate-content.ts` — no invalid MDX files.
- [ ] `lighthouse` job: runs Playwright + Lighthouse CI against preview URL; fails if mobile score < 90.
- [ ] `test:e2e` job: Playwright against preview URL with Supabase local emulator.
- [ ] Deploy to Vercel triggered only after all jobs pass.
- [ ] Secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` stored in GitHub/Vercel secrets — never hard-coded.

---

## 9. Proposed Folder Structure

```
Backprop-Lab/
├── CLAUDE.md                        ← this file
├── STYLE.md                         ← design tokens and neo-brutalist rules (forthcoming)
├── README.md
│
├── content/
│   └── formulas/
│       ├── llm/
│       │   └── *.mdx
│       ├── rl/
│       │   └── *.mdx
│       └── shared/
│           └── *.mdx
│
├── supabase/
│   ├── migrations/
│   │   ├── 00001_create_profiles.sql
│   │   ├── 00002_create_formula_progress.sql
│   │   ├── 00003_create_quiz_attempts.sql
│   │   ├── 00004_create_review_queue.sql
│   │   ├── 00005_create_streaks.sql
│   │   ├── 00006_create_analytics_tables.sql
│   │   ├── 00007_rls_policies.sql
│   │   ├── 00008_submit_quiz_rpc.sql
│   │   └── 00009_public_progress_summary_view.sql
│   ├── functions/
│   │   └── refresh-analytics/
│   │       └── index.ts
│   └── seed.sql                     ← dev-only seed data
│
├── src/
│   ├── app/                         ← Next.js App Router
│   │   ├── layout.tsx               ← root layout (font, skip-link, nav)
│   │   ├── page.tsx                 ← landing page
│   │   ├── formulas/
│   │   │   ├── page.tsx             ← F-02 browse/index
│   │   │   └── [id]/
│   │   │       └── page.tsx         ← F-01 formula page
│   │   ├── dashboard/
│   │   │   └── page.tsx             ← F-07
│   │   ├── review/
│   │   │   └── page.tsx             ← F-05
│   │   ├── card/
│   │   │   └── [userId]/
│   │   │       └── page.tsx         ← F-08
│   │   ├── analytics/
│   │   │   └── page.tsx             ← F-09
│   │   └── api/
│   │       ├── quiz/
│   │       │   └── submit/
│   │       │       └── route.ts     ← POST, server-grades quiz
│   │       └── og/
│   │           └── card/
│   │               └── [userId]/
│   │                   └── route.ts ← OG image generation
│   │
│   ├── components/
│   │   ├── formula/
│   │   │   ├── FormulaEquation.tsx
│   │   │   ├── PlainExplanation.tsx
│   │   │   ├── ModelUsage.tsx
│   │   │   ├── WorkedExample.tsx
│   │   │   ├── NumpySnippet.tsx     ← talks to Pyodide worker
│   │   │   ├── SourcePaper.tsx
│   │   │   └── MasteryCheck.tsx     ← 3-question quiz UI
│   │   ├── dashboard/
│   │   │   ├── RoadmapRow.tsx
│   │   │   ├── StreakWidget.tsx
│   │   │   ├── ProgressCharts.tsx
│   │   │   └── NextUpCard.tsx
│   │   ├── review/
│   │   │   └── ReviewCard.tsx
│   │   ├── progress-card/
│   │   │   └── PublicCard.tsx
│   │   ├── analytics/
│   │   │   ├── DauChart.tsx
│   │   │   └── FormulaStatsTable.tsx
│   │   └── ui/                      ← shared primitives
│   │       ├── Badge.tsx
│   │       ├── Button.tsx
│   │       ├── AuthModal.tsx
│   │       └── SkipLink.tsx
│   │
│   ├── lib/
│   │   ├── server/                  ← server-only modules
│   │   │   ├── gradeQuiz.ts         ← imports 'server-only'
│   │   │   ├── sm2.ts               ← SM-2 algorithm
│   │   │   └── supabaseAdmin.ts     ← service role client
│   │   ├── client/
│   │   │   └── supabaseBrowser.ts   ← anon key client
│   │   ├── content.ts               ← MDX file reading utilities
│   │   └── utils.ts
│   │
│   ├── workers/
│   │   └── pyodide.worker.ts        ← F-03
│   │
│   ├── actions/                     ← Next.js Server Actions
│   │   ├── markRead.ts
│   │   └── updatePublicSharing.ts
│   │
│   ├── types/
│   │   ├── formula.ts               ← FormulaFrontmatter + Zod schema
│   │   ├── progress.ts
│   │   ├── supabase.ts              ← generated DB types (supabase gen types)
│   │   └── worker.ts                ← Pyodide worker message discriminated union
│   │
│   └── middleware.ts
│
├── e2e/
│   ├── formula.spec.ts
│   ├── dashboard.spec.ts
│   ├── review.spec.ts
│   ├── progress-card.spec.ts
│   └── analytics.spec.ts
│
├── scripts/
│   └── validate-content.ts
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── public/
│   └── fonts/                       ← self-hosted typeface files
│
├── next.config.mjs
├── tailwind.config.ts
├── tsconfig.json                    ← "strict": true
├── vitest.config.ts
├── playwright.config.ts
├── .env.local.example               ← template (never commit real secrets)
└── package.json
```

---

## 10. Data Flow Summary

```
Browser                     Next.js Server              Supabase
──────────────────────────────────────────────────────────────────
User submits quiz answers
  POST /api/quiz/submit ──► route.ts
                             validate JWT
                             gradeQuiz(answers) ────────────────►
                             sm2(prev state)                      DB RPC submit_quiz():
                             ◄──────────────── result ───────────  INSERT quiz_attempts
                                                                    UPSERT formula_progress
                                                                    UPSERT review_queue
                                                                    UPDATE streaks
                             return { newState, score,
                                      nextReview }
  ◄── JSON response ────────

User visits /formula/[id]
  GET (static) ───────────► page.tsx (SSG)
                             reads MDX at build time
  ◄── HTML + KaTeX ─────────

  (if logged in)             Server Component
                             supabase.from('formula_progress')
                             .select() ─────────────────────────► RLS: uid = user_id
                             ◄────── current state ──────────────
  ◄── state badge ──────────

Pyodide snippet
  click "Run" ─────────────► pyodide.worker.ts (Web Worker)
                              Pyodide.runPythonAsync(code)
  ◄── stdout / error ───────
```

---

## 11. Environment Variables

| Variable                        | Scope           | Purpose                                        |
| ------------------------------- | --------------- | ---------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | client + server | Supabase project URL                           |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | Anon key (safe to expose; RLS enforces access) |
| `SUPABASE_SERVICE_ROLE_KEY`     | server only     | Admin operations in route handlers             |
| `SUPABASE_URL`                  | server only     | Supabase URL for server-only clients           |
| `NEXT_PUBLIC_SITE_URL`          | client + server | Canonical site URL for OG and redirect         |

**Rule:** Any variable not prefixed `NEXT_PUBLIC_` must never be accessed in a client component or in a file without `import 'server-only'`.

---

## 12. What Not to Do

The following are explicitly banned. Any code doing these things should be rejected in review:

- `border-radius` > 0 anywhere in component code.
- `linear-gradient`, `radial-gradient` in component styles.
- `box-shadow` with a non-zero blur radius.
- Calling Supabase `.update({ state: 'mastered' })` from a client component or browser-side code.
- `import { createClient } from '@supabase/supabase-js'` in a server action using the service role key without `import 'server-only'`.
- `any` in TypeScript (enforced by `strict` + `@typescript-eslint/no-explicit-any`).
- Loading external fonts from Google Fonts CDN or any other third-party host.
- Adding any analytics pixel, beacon, or script from a third party.
- Storing secrets in `.env.local` committed to the repo.
- Running Pyodide on the main thread.
- Using `Math.random()` for quiz grading logic (use deterministic server logic only).
- Using `window.location` or client-side redirects to protect private routes (use `middleware.ts`).

---

## 13. Glossary

| Term              | Definition                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------- |
| **Formula**       | A single mathematical expression with its full page content (all 7 sections)             |
| **State**         | One of `read`, `practiced`, `mastered` — a formula's learning state for a given user     |
| **Mastery**       | `state = 'mastered'`; only the server may set this                                       |
| **SM-2**          | SuperMemo 2 spaced-repetition algorithm                                                  |
| **Due**           | A formula whose `review_queue.due_at <= now()`                                           |
| **Owner**         | The site operator; has `role = 'owner'` in JWT; can access `/analytics`                  |
| **Progress Card** | A public shareable page at `/card/[userId]` showing a user's learning snapshot           |
| **RLS**           | Row-Level Security — Supabase/Postgres feature ensuring users only access their own data |
| **Pyodide**       | CPython compiled to WebAssembly; runs Python snippets in the browser                     |
| **Route Handler** | Next.js App Router API route (`route.ts`); runs on the server                            |
| **Server Action** | Next.js server-side function called directly from a React component                      |

---

_End of CLAUDE.md. Do not write application co
de until `STYLE.md` is delivered and both files are reviewed._
