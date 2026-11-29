# STYLE.md — Backprop Lab Design System

> Neo-brutalist. Every decision is intentional. When in doubt, make it heavier.

---

## 1. Design Philosophy

Backprop Lab uses a **neo-brutalist** visual language: raw borders, hard shadows, zero rounding,
flat colour, maximum contrast. No decoration that does not carry meaning.

| Banned                  | Allowed                     |
| ----------------------- | --------------------------- |
| `border-radius` > 0     | Square corners everywhere   |
| Gradients (decorative)  | Flat solid fills            |
| Soft / blurred shadows  | Hard offset shadows only    |
| Glassmorphism / frosted | Opaque surfaces             |
| Third-party font CDNs   | Self-hosted via `next/font` |
| External trackers       | First-party analytics only  |

---

## 2. Colour Tokens

All colours are CSS custom properties. Components reference `var(--color-*)` via Tailwind utilities.

### Light Mode (default)

| Token             | Value     | Usage                                           |
| ----------------- | --------- | ----------------------------------------------- |
| `--color-paper`   | `#F4F0E6` | Page background, card surfaces, button surfaces |
| `--color-ink`     | `#000000` | All text, borders, shadows                      |
| `--color-border`  | `#000000` | Borders and hard shadows (= ink in light mode)  |
| `--color-yellow`  | `#FFD600` | "Read" state, primary button                    |
| `--color-blue`    | `#3D5AFE` | "Practiced" state, focus rings                  |
| `--color-green`   | `#00E676` | "Mastered" state                                |
| `--color-red`     | `#FF3B30` | "Review overdue", danger actions                |
| `--color-band`    | `#000000` | Sticky top bar background (always pure black)   |
| `--color-on-band` | `#F4F0E6` | Text and stamped wordmark inside sticky top bar |

### Dark Mode (`.dark` class on ancestor element)

| Token            | Value     | Change                                       |
| ---------------- | --------- | -------------------------------------------- |
| `--color-paper`  | `#000000` | Inverted: ink-black background               |
| `--color-ink`    | `#F4F0E6` | Inverted: paper-cream text                   |
| `--color-border` | `#FFFFFF` | White borders (not cream — maximum contrast) |
| `--color-band`   | `#000000` | Unchanged — sticky top bar stays pure black  |
| Accent colours   | unchanged | Yellow, blue, green, red stay identical      |

### WCAG AA Contrast Matrix

Every text/background pair in the UI must pass the threshold shown:

| Foreground          | Background       | Ratio     | Threshold | Pass? |
| ------------------- | ---------------- | --------- | --------- | ----- |
| Ink `#000000`       | Paper `#F4F0E6`  | 18.45 : 1 | 4.5 : 1   | ✅    |
| Paper `#F4F0E6`     | Ink `#000000`    | 18.45 : 1 | 4.5 : 1   | ✅    |
| On-Yellow `#000000` | Yellow `#FFD600` | 14.87 : 1 | 4.5 : 1   | ✅    |
| On-Blue `#F4F0E6`   | Blue `#3D5AFE`   | 4.51 : 1  | 4.5 : 1   | ✅    |
| On-Green `#000000`  | Green `#00E676`  | 12.58 : 1 | 4.5 : 1   | ✅    |
| On-Red `#000000`    | Red `#FF3B30`    | 5.92 : 1  | 4.5 : 1   | ✅    |
| On-Band `#F4F0E6`   | Band `#000000`   | 18.45 : 1 | 4.5 : 1   | ✅    |
| White `#FFFFFF`     | Ink `#000000`    | 21.00 : 1 | 4.5 : 1   | ✅    |

> **Rule:** Never use `--color-ink` or `--color-paper` directly as text on fixed accent backgrounds (`yellow`, `blue`, `green`, `red`), because those surface tokens invert in `.dark` mode while accent fills stay fixed. Always use `--color-on-yellow`, `--color-on-blue`, `--color-on-green`, and `--color-on-red` so contrast holds across both themes.

---

## 3. Typography

Three typefaces, each with a strict role. Never mix roles.

### Space Grotesk — Headings

```
Font family : Space Grotesk
Weight      : 700 (Bold)
Transform   : UPPERCASE
Tracking    : -0.04em (tight)
Sizes       : clamp-based, up to 7rem on desktop
```

| Scale token | CSS clamp                             | Desktop cap |
| ----------- | ------------------------------------- | ----------- |
| `display`   | `clamp(2.5rem, 6vw + 1rem, 7rem)`     | 7 rem       |
| `h1`        | `clamp(1.75rem, 4vw + 0.75rem, 4rem)` | 4 rem       |
| `h2`        | `clamp(1.5rem, 3vw + 0.5rem, 3rem)`   | 3 rem       |
| `h3`        | `clamp(1.25rem, 2vw + 0.5rem, 2rem)`  | 2 rem       |

### JetBrains Mono — Labels & Metadata

```
Font family : JetBrains Mono
Weight      : 400–700
Transform   : UPPERCASE
Tracking    : 0.08em (wide)
Size        : 12px (0.75rem) fixed — never scales up
```

Used for: tags, badges, timestamps, keyboard shortcuts, state indicators, metadata captions.

### Source Serif 4 — Prose

```
Font family : Source Serif 4
Weight      : 400 (regular), 600 (semi-bold for emphasis)
Size        : 18px (1.125rem) base
Line height : 1.65
Max width   : 68ch
```

Used for: formula explanations, plain-English descriptions, body text in formula pages.

---

## 4. Borders

| Property | Value                                               |
| -------- | --------------------------------------------------- |
| Width    | **3px**                                             |
| Style    | `solid`                                             |
| Colour   | `var(--color-border)` (ink in light, white in dark) |
| Radius   | **0px** everywhere — no exceptions                  |

---

## 5. Shadows

One shadow system: hard offset, zero blur, `var(--color-border)` colour.

| Token            | Value                           | When                                     |
| ---------------- | ------------------------------- | ---------------------------------------- |
| `shadow-hard`    | `6px 6px 0 var(--color-border)` | Resting state of interactive surfaces    |
| `shadow-hard-sm` | `3px 3px 0 var(--color-border)` | Hover state (element translates 3px 3px) |
| `shadow-none`    | —                               | Active / fully pressed state             |

---

## 6. Interactions

The press effect creates a physical push-button illusion by combining translation and shadow shrink.

```
Resting : translate(0, 0)       shadow: 6px 6px 0 var(--color-border)
Hover   : translate(3px, 3px)   shadow: 3px 3px 0 var(--color-border)
Active  : translate(6px, 6px)   shadow: none
```

Transition: `transform, box-shadow` at **80 ms**, `timing: linear`.

```css
/* Disabled when user prefers reduced motion */
@media (prefers-reduced-motion: reduce) {
  .transition-interact {
    transition: none !important;
  }
}
```

---

## 7. Focus

All interactive elements use a **4px solid blue (`#3D5AFE`) outline** with **2px offset**.
No focus rings are suppressed. `:focus-visible` is used to avoid showing focus on mouse clicks.

---

## 8. Layout & Editorial Grid Language

Backprop Lab pages follow a **printed engineering form** architecture:

### 8.1 12-Column Printed-Form Grid

- Major bands sit on a 12-column CSS grid (`grid-cols-12` on desktop, collapsing cleanly to full-width stacked cells at `360px` mobile).
- Every major band is separated by a **visible `3px solid var(--color-border)` horizontal rule** (`border-b-3 border-border`).
- Adjacent columns inside a band are separated by **visible `3px` vertical rules** (`lg:border-r-3 lg:border-border` on desktop, `border-b-3 lg:border-b-0` when stacked on mobile).

### 8.2 Sticky Top Bar & Stamped Wordmark

- Single **black band** (`bg-band text-on-band`, `#000000` background with `#F4F0E6` text in both light and dark themes), `sticky top-0 z-40`, bounded below by a `3px` rule.
- The logo is a **stamped wordmark**: uppercase Space Grotesk 700 framed inside a sharp rectangular stamp border (`border-3 border-on-band`) with zero rounding and no rotation on navigation links.

### 8.3 Asymmetric Hero & Single Decorative Sticker

- Hero spans 12 columns asymmetrically (`8 cols` primary title/prose/actions + `4 cols` technical metadata/specimen rail separated by a `3px` vertical rule).
- Contains **at most one decorative sticker element rotated `-3deg`** (`-rotate-3`) inside the metadata rail.
- The `-3deg` sticker holds short stamp metadata only (never prose or reading paragraphs).

### 8.4 Oversized Section Numbers (`01` to `20`)

- Major sections render zero-padded index numbers **`01` through `20`** behind their section header (`z-0`, `aria-hidden="true"`).
- Rendered in Space Grotesk 700, `clamp(4rem, 10vw, 8.5rem)`, transparent fill with **`2px var(--color-border)` outline stroke** (`-webkit-text-stroke: 2px var(--color-border); color: transparent;`).
- Section header text sits at `relative z-10` with a solid `bg-paper` text plate so outline strokes never reduce heading contrast.

### 8.5 Formula Marquee Ticker

- Full-width horizontal band of uppercase `JetBrains Mono` formula names (`border-b-3 border-border`, `bg-yellow text-on-yellow`).
- Scrolls smoothly via CSS `@keyframes marquee`.
- **Paused under reduced motion**: `@media (prefers-reduced-motion: reduce)` halts the animation at `translateX(0)` and wraps cleanly.

### 8.6 Flat & Quiet Prose Rule

> **Hard rule:** Rotation and offset effects are **decorative only** and must **never** be applied to elements that contain reading text. All prose areas (`Source Serif 4`, explanations, worked examples, descriptions) stay **flat (`0deg`) and quiet** inside unrotated `bg-paper` cells.

---

## 9. Component Specifications

### Button

- Variants: `primary` (yellow bg, ink text), `secondary` (paper bg, ink text), `danger` (red bg, ink text)
- Font: Space Grotesk 700 uppercase
- Border: 3px ink, shadow-hard resting
- Sizes: `sm` / `md` / `lg`

### Card

- Border: 3px ink, shadow-hard
- Background: paper
- Optional `interactive` prop applies hover/active press effect

### Tag

- Border: 3px ink
- Font: JetBrains Mono 12px uppercase
- Variants map to learning states: default / read / practiced / mastered / overdue

### Tabs (Folder Tabs)

- Active tab: paper bg, no bottom border, overlaps panel top border by 3px (z-index: 10)
- Inactive tabs: ink bg, paper text, fully bordered
- Content panel: border all four sides, paper bg, sits at z-index: 0

### Dialog

- Uses native `<dialog>` element (`.showModal()` for focus trap)
- Backdrop: `rgba(0,0,0,0.6)` in light; `rgba(255,255,255,0.15)` in dark
- Header: title + close button, separated by 3px border-bottom

### Toast (Slanted Sticker)

- `transform: rotate(-2deg)` — the "slanted sticker" effect
- Position: fixed bottom-right
- Font: JetBrains Mono uppercase
- Colour by type: info=blue+paper, success=green+ink, error=red+ink, warning=yellow+ink

### Input

- Bottom border only: 4px solid `var(--color-border)`
- No border on other three sides
- Focus: 4px blue outline, 2px offset, bottom border turns blue
- Error: bottom border turns red

### Skeleton

- Background: `repeating-linear-gradient(-45deg, ink 0 10px, paper 10px 20px)` — hazard stripes
- Border: 3px ink
- `role="status"`, `aria-label`, `aria-busy="true"`

### ProgressBlock

- Grid of equal-sized square cells
- Cell count ≈ sqrt(total) × sqrt(total) for a square layout
- Cell colours: mastered=green, practiced=blue, read=yellow, overdue=red, empty=transparent+border
- `role="img"` with `aria-label` summarising counts
- Visible text label below the grid

---

## 10. Dark Mode Implementation

```tsx
// Apply dark mode to a subtree:
;<div className="dark">
  <div className="bg-paper text-ink">{/* All children automatically use dark-mode tokens */}</div>
</div>

// Apply to the whole page (via ThemeProvider or toggle):
document.documentElement.classList.toggle('dark')
```

The `darkMode: 'class'` strategy in `tailwind.config.ts` enables this.

---

## 11. Anti-Patterns

Do not do any of the following — ever:

```
❌ className="rounded-lg"       // any border-radius
❌ shadow-sm / shadow-md        // Tailwind's soft shadows
❌ bg-gradient-to-r ...         // gradients
❌ backdrop-blur                // glassmorphism
❌ border-gray-200              // non-ink border colours
❌ text-sm text-gray-500        // grey text that fails contrast
❌ <input style="color: white"> // paper text on paper background
```

---

## 12. Product Voice

Backprop Lab sounds like a tough, fair systems instructor speaking over clean blueprint paper. Copy does not cheer, pad, apologize, or hand-hold.

### Five Rules

1. **Short & blunt** — Cut filler words (`"Oops"`, `"Looks like"`, `"Please try again later"`, `"Welcome to"`, `"Congratulations"`). State the fact in the fewest words that stay accurate.
2. **Uppercase labels** — Stamps, buttons, tags, badge names, toast titles, empty-state headers, and error headers use `ALL CAPS` in `--font-jetbrains-mono` or `--font-space-grotesk` (`font-mono` / `font-heading`). Supporting prose stays plain-sentence `--font-source-serif` (`font-serif`), flat and scannable.
3. **Zero exclamation marks (`!`)** — Never use `!` anywhere in the UI: not in toasts (`COPIED`, never `COPIED!`), not in badge names, not in quiz outcomes, not in landing copy, not in share text. End sentences with `.` or separate labels with `//` or `·`.
4. **Honest & slightly dry** — Never inflate partial effort. Reading an equation is not running code; running code is not passing a server-graded check. Canonical line:
   `NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT.`
5. **Always clear about what to do next** — Every empty state, zero counter, failed check, daily limit, or error message ends with one concrete next step (`PASS 2 OF 3 QUESTIONS`, `START WITH ATTENTION`, `WAIT UNTIL TOMORROW`, `SIGN IN AS GUEST`, `TYPE "DELETE MY ACCOUNT"`).

### Copy Standards by Surface

| Surface                     | Avoid                                           | Use                                                                                               |
| --------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Landing headline**        | Generic brand name only or `"Placeholder copy"` | `READ THE MATH. RUN IT. PROVE IT.`                                                                |
| **Quiz fail after reading** | `"Nice try! Almost there — try again!"`         | `NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT. PASS 2 OF 3 QUESTIONS TO EARN MASTERY.`         |
| **Copy action feedback**    | `COPIED!` / `COPIED LINK!`                      | `COPIED` / `LINK COPIED` / `POST COPIED`                                                          |
| **Empty states**            | `"All caught up! Nothing here yet"`             | `NOTHING DUE. MASTER A FORMULA IN LEARN TO START 1, 3, 7, AND 21 DAY REVIEWS.`                    |
| **Badge names & copy**      | Cute puns or cheerleading (`"Amazing job!"`)    | `READ ONE`, `CODE RAN`, `FIRST BLOOD`, `TEN PROVEN`, `SEVEN IN A ROW`, `NO DAYS OFF`, `01 PROVEN` |
| **Error alerts**            | `"Something went wrong"` / `"Request failed"`   | `CHECK NOT GRADED. RETRY SUBMISSION OR RELOAD THE PAGE.`                                          |
| **Rate limits & conflicts** | `"Whoa, slow down!"` / silent overwrites        | `DAILY LIMIT HIT (10 / DAY). RE-READ THE WORKED EXAMPLE AND COME BACK TOMORROW.`                  |

### Self-Check Before Shipping Copy

- Zero exclamation marks (`!`) in UI copy, error alerts, buttons, badges, or toasts.
- Zero `"Placeholder"` or `"SKELETON BUILD"` labels in production routes.
- Every empty state and error banner states both **what is true right now** and **what to do next**.

---

_End of STYLE.md. When STYLE.md and CLAUDE.md conflict, CLAUDE.md wins on security; STYLE.md wins on design._
