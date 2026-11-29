# Backprop Lab — Hand-Drawn Notebook Design Brief

> **UX quality first, style second.** A friendly, smart study notebook that makes hard ML and RL math feel doable, honest, and memorable — never childish, never noisy, never harder to read.

---

## 1. Target Users

1. **Beginner ML / RL Engineer (Intimidated by Notation)**
   - **Needs:** Plain-English intuition before symbols, concrete numbers before proofs, gentle scaffolding (hint ladders) when stuck, and a clear starting path without login walls.
   - **Fear:** Dense textbook walls of Greek letters, opaque error messages, or feeling judged for getting a check wrong.
2. **Intermediate Engineer (Fast Lookup + Proof of Mastery)**
   - **Needs:** Instant `Cmd/Ctrl+K` formula search, crisp KaTeX equations with one-click **Copy LaTeX**, runnable in-browser NumPy snippets, and spaced-repetition recall checks that prove retention rather than passive reading.
   - **Fear:** Fluff, slow bloated pages, distorted math, or fake "100% complete" badges earned just by scrolling.

---

## 2. Target Feeling

**A well-kept engineering study notebook:** warm cream graph paper (`#FBF7EE`), dark fountain-pen ink (`#1F2A44`), pencil margin notes (`#5B6475`), highlighter yellow (`#FFE066`) for what you just read, pen blue (`#2F6FED`) for code you ran, marker green (`#1FA463`) for checks you passed, and red pencil (`#E5484D`) for reviews due. In dark mode, a crisp classroom chalkboard (`#1B2230`) with chalk cream text (`#F2EFE6`).

---

## 3. Five Design Principles

1. **Clarity Over Decoration:** Every sketch, border, arrow, or margin note must clarify structure, state, or math. If a doodle does not help the learner orient or understand, cut it.
2. **Handwriting for Personality, Typefaces for Reading:** `Caveat Brush` and `Patrick Hand` give warmth to headings, tabs, buttons, and margin annotations; `Source Serif 4` (`18px / 1.65`, `max 68ch`) and `JetBrains Mono` handle all prose, code, numbers, and quiz stems. A persistent **Readable Mode** swaps all handwriting fonts to clean sans-serif on demand.
3. **Every Doodle Carries Meaning:** Progress blocks use scribble hatching + text labels, streaks use 5-bar tally marks, state stamps rotate at most `3deg`, and the dashboard curriculum is a 20-stop study trail. Decorative SVGs are `aria-hidden="true"`.
4. **Progress Must Feel Earned and Honest:** Reading marks `READ` (highlighter yellow), running NumPy marks `PRACTICED` (pen blue), and only passing the server-graded 3-question check marks `MASTERED` (marker green).
5. **Fast on a Cheap Phone:** Heavy drawing (`roughjs`) is capped at `<= 40` shapes per page and used only for hero/card/button accents; repeated rows/tags use pure CSS irregular borders (`Tier 1`), static doodles use tiny inline SVGs (`Tier 3`), and formula page JS stays `< 150 KB` gzipped (excluding Pyodide).

---

## 4. Explicit Anti-Patterns (Never Ship)

| Anti-Pattern                       | Rule                                                                                                                                                              |
| :--------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wobbly equations**               | Never apply `feTurbulence`, displacement filters, or rotation to KaTeX math. Equations sit inside clean, high-contrast notebook cards.                            |
| **Handwriting in paragraphs**      | Never use `Caveat Brush` or `Patrick Hand` for prose paragraphs, quiz questions/options, or code.                                                                 |
| **Decoration that blocks content** | No rotated sticky notes or doodles overlapping text, no floating banners covering mobile primary CTAs without clearance, and zero horizontal overflow at `360px`. |
| **More than one idea per screen**  | Landing hero has one promise, one primary CTA (`START LEARNING`), and one attention-matrix preview. Formula slabs keep one focused concept per card.              |
| **Fake progress**                  | No client-writable mastery, no inflated completion percentages, and explicit copy when a formula is only read (`NOT MASTERED YET. YOU READ IT. NOW PROVE IT.`).   |

---

## 5. Stage-by-Stage Architecture Decisions

- **Stage 2 (Tokens & Fonts):** Light paper `#FBF7EE` + faint `24px` CSS graph-paper grid; Dark chalkboard `#1B2230` + `#F2EFE6`; all foreground/background pairs verified against WCAG AA (`>= 4.5:1` normal text, `>= 3.0:1` UI/large) via `tests/contrast.test.ts`; Readable Mode persisted in `localStorage` via `data-readable="true"` on `<html>`.
- **Stage 3 (Three-Tier Drawing System):**
  - _Tier 1 (CSS):_ Irregular hand-drawn radii (`255px 15px 225px 15px / 15px 225px 15px 255px`) + `2px` ink borders for repeated tags, list rows, and table cells.
  - _Tier 2 (`roughjs` SVG):_ Deterministic `seed` derived from a stable `id` hash so SSR and client initial SVG match (`ResizeObserver` redraws only when dimensions change), guarded by a page-level `<= 40` rough-shape cap.
  - _Tier 3 (Inline SVG Doodles):_ 12 hand-coded inline SVG components (`arrow`, `loop-arrow`, `star`, `circled-highlight`, `bracket`, `spiral`, `lightbulb`, `neural-net`, `attention-matrix`, `tape-strip`, `sticky-note`, `tally-marks`), zero external/stock/AI assets.
- **Stage 4 (Components):** Notebook `Button`, `Card` (with optional masking tape), `Tag`, `Tabs` (index tabs), `Dialog` & `Toast` (sticky notes), `Input` (pen underline + `3px` pen-blue focus ring), `Skeleton` (pencil scribble shimmer), `ProgressBlock` (scribble-hatched square + text), `TallyStreak` (groups of 5), `Stamp` (`<= 3deg`), and `CommandPalette` (`Cmd/Ctrl+K`).
- **Stage 5 (Pages & Flows):** Desktop top bar + mobile 4-item bottom tab bar (`Learn`, `Review`, `Dashboard`, `Profile`, `>= 44px` targets, bottom padding clearance); 3-step skippable onboarding; 3-column desktop / drawer mobile formula page with Copy LaTeX + 3-step hint ladder + mastery stamp stars; 20-stop SVG trail map dashboard + dot heatmap; friendly doodle 404/500/empty states.
- **Stage 6 (Motion):** `120–300ms` hover wiggle (`1deg`), `stroke-dashoffset` line-draw reveal, sticky-note peel, and stamp thud; all disabled or instant under `prefers-reduced-motion: reduce`.
- **Stage 7 & 8 (Quality Bar & Docs):** `16px+` body text, `44px+` tap targets, WCAG AA in both themes + Readable Mode, formula JS `< 150 KB` gzipped, LCP `< 2.5s`, CLS `< 0.05`, Lighthouse Perf `> 90` & A11y `> 95`, updated `STYLE.md`, `/design`, `next/og` notebook share card, and `docs/after` screenshots.
