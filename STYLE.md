# STYLE.md — Backprop Lab Hand-Drawn Notebook Design System

> UX quality first, style second. A friendly, smart study notebook that makes hard ML and RL math feel doable, honest, and memorable.

---

## 1. Design Philosophy & Voice

- **Target users:** Beginners who find notation intimidating, and intermediate engineers looking for a fast lookup and honest proof of mastery.
- **Voice:** Friendly, plain, slightly playful, always telling the learner what to do next, with zero exclamation-mark spam (for example: `NOT MASTERED YET. YOU READ IT. NOW PROVE IT.`).
- **Anti-patterns:** No wobbly equations, no handwriting in prose paragraphs or quizzes, no decoration overlapping text, no fake progress.

---

## 2. Colour Tokens (WCAG AA Enforced)

### Light Mode — Warm Graph Paper (`#FBF7EE`)

| Token            | Hex       | Usage                                                        |
| :--------------- | :-------- | :----------------------------------------------------------- |
| `--color-paper`  | `#FBF7EE` | Background with faint `24px` CSS graph-paper grid            |
| `--color-ink`    | `#1F2A44` | Pen-ink primary text & borders                               |
| `--color-pencil` | `#5B6475` | Pencil-gray margin notes & captions                          |
| `--color-yellow` | `#FFE066` | Highlighter yellow (`READ`, primary actions; text `#1F2A44`) |
| `--color-blue`   | `#2F6FED` | Pen blue (`PRACTICED`, focus rings; text `#FFFFFF`)          |
| `--color-green`  | `#1FA463` | Marker green (`MASTERED`; text `#0D1526`)                    |
| `--color-red`    | `#E5484D` | Red pencil (`OVERDUE`, danger; text `#0D1526`)               |

### Dark Mode — Classroom Chalkboard (`#1B2230`)

| Token                                            | Hex                               | Usage                                                   |
| :----------------------------------------------- | :-------------------------------- | :------------------------------------------------------ |
| `--color-paper`                                  | `#1B2230`                         | Chalkboard canvas with subtle grid                      |
| `--color-ink`                                    | `#F2EFE6`                         | Chalk cream primary text                                |
| `--color-pencil`                                 | `#A9B4C7`                         | Secondary chalk captions                                |
| `--color-border`                                 | `#E8E3D5`                         | Chalk borders                                           |
| `--color-blue` / `--color-green` / `--color-red` | `#5C93FF` / `#2ECC7A` / `#FF6B6E` | Re-tuned chalkboard accents (`>= 4.5:1` with `#0D1526`) |

---

## 3. Typography & Readable Mode

- **Display (`Caveat Brush`):** `h1`, `h2` display headings (`1.25` modular scale).
- **UI & Labels (`Patrick Hand`):** Buttons, tags, tabs, margin annotations.
- **Prose (`Source Serif 4`, `18px / 1.65`, `max 68ch`):** Explanations, worked examples, quiz stems & options.
- **Code & Numbers (`JetBrains Mono`):** NumPy code, numeric inputs, counters, dates.
- **Readable Mode:** Toggle in Settings & Footer sets `data-readable="true"` on `<html>` (persisted in `localStorage`) to swap all handwriting fonts to clean system sans-serif.

---

## 4. Three-Tier Drawing System

1. **Tier 1 (CSS only):** Irregular hand-drawn radii (`255px 15px 225px 15px / 15px 225px 15px 255px`) + `2px` pen-ink borders for repeated cards, tags, and rows.
2. **Tier 2 (`roughjs` SVG):** `RoughBox`, `RoughUnderline`, `RoughArrow`, `RoughCheckbox` with deterministic seeds (`hashSeed(id)`), `ResizeObserver`, and a **40-shape per-page budget cap**.
3. **Tier 3 (Static Inline SVG Doodles):** 12 hand-coded doodles (`arrow`, `loop-arrow`, `star`, `circled-highlight`, `bracket`, `spiral`, `lightbulb`, `neural-net`, `attention-matrix`, `tape-strip`, `sticky-note`, `tally-marks`), all `aria-hidden="true"`, zero `feTurbulence` filters, zero external assets.

---

## 5. Motion & Accessibility

- **Motion (`120–300ms`):** `1deg` hover wiggle + `2px` pressed sink on buttons, `stroke-dashoffset` line-draw reveal, sticky-note peel toast, and stamp thud — all disabled or instant under `prefers-reduced-motion: reduce`.
- **Accessibility:** `3px` solid pen-blue focus ring (`offset 2px`), `>= 44px` tap targets, mobile 4-item bottom tab bar with clearance, `16px+` body text, and automated WCAG AA contrast checks in `tests/contrast.test.ts`.

---

## 12. Product Voice

- Friendly, plain, slightly playful, always telling the learner what to do next, with **zero exclamation marks** anywhere in UI copy, badges, or error messages.
- Canonical honest mastery reminders: `NOT MASTERED YET. YOU READ IT. NOW PROVE IT.` and `NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT.`
