# Backprop Lab

> Interactive math reference for engineers building LLMs and RL agents.

Every formula has an equation, plain explanation, worked numeric example, runnable NumPy snippet, source paper link, and a 3-question mastery check. Learning is tracked per-user with spaced-repetition scheduling, streaks, and a shareable progress card.

## Stack

| Layer          | Choice                                    |
| -------------- | ----------------------------------------- |
| Framework      | Next.js 14 App Router + TypeScript strict |
| Styling        | Tailwind CSS (neo-brutalist)              |
| Content        | MDX + KaTeX                               |
| Database       | Supabase (Postgres + Auth + RLS)          |
| Code execution | Pyodide in a Web Worker                   |
| Charts         | Recharts                                  |
| Tests          | Vitest + Playwright                       |
| Deployment     | Vercel                                    |

## Getting Started

```bash
# 1. Install dependencies
pnpm install

# 2. Set up environment variables
cp .env.example .env.local
# Fill in your Supabase credentials

# 3. Run the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command                 | Description              |
| ----------------------- | ------------------------ |
| `pnpm dev`              | Start dev server         |
| `pnpm build`            | Production build         |
| `pnpm typecheck`        | TypeScript type check    |
| `pnpm lint`             | ESLint                   |
| `pnpm format`           | Prettier (write)         |
| `pnpm format:check`     | Prettier (check only)    |
| `pnpm test`             | Vitest unit tests        |
| `pnpm test:watch`       | Vitest in watch mode     |
| `pnpm test:coverage`    | Vitest with coverage     |
| `pnpm test:e2e`         | Playwright E2E tests     |
| `pnpm validate-content` | Validate MDX frontmatter |

## Architecture

See [`CLAUDE.md`](./CLAUDE.md) for the full specification: security rules, database schema, folder structure, and feature definitions of done.

Design tokens and neo-brutalist rules: `STYLE.md` (forthcoming).

## Security

- Mastery state is **only** written server-side after server-graded quiz submission.
- Every Supabase table has Row-Level Security enabled.
- No third-party tracking scripts.
- Secrets never committed — use `.env.local` (gitignored).
