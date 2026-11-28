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

| Token            | Value     | Usage                                           |
| ---------------- | --------- | ----------------------------------------------- |
| `--color-paper`  | `#F4F0E6` | Page background, card surfaces, button surfaces |
| `--color-ink`    | `#000000` | All text, borders, shadows                      |
| `--color-border` | `#000000` | Borders and hard shadows (= ink in light mode)  |
| `--color-yellow` | `#FFD600` | "Read" state, primary button                    |
| `--color-blue`   | `#3D5AFE` | "Practiced" state, focus rings                  |
| `--color-green`  | `#00E676` | "Mastered" state                                |
| `--color-red`    | `#FF3B30` | "Review overdue", danger actions                |

### Dark Mode (`.dark` class on ancestor element)

| Token            | Value     | Change                                       |
| ---------------- | --------- | -------------------------------------------- |
| `--color-paper`  | `#000000` | Inverted: ink-black background               |
| `--color-ink`    | `#F4F0E6` | Inverted: paper-cream text                   |
| `--color-border` | `#FFFFFF` | White borders (not cream — maximum contrast) |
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

## 8. Component Specifications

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

## 9. Dark Mode Implementation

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

## 10. Anti-Patterns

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

_End of STYLE.md. When STYLE.md and CLAUDE.md conflict, CLAUDE.md wins on security; STYLE.md wins on design._
