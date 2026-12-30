# Research Workspace — Design System Contract (`DESIGN.md`)

This document is the single source of truth for visual design, tokens, layout grammar, accessibility, and anti-slop rules across **Research Workspace**. Read this before creating or modifying any UI component.

---

## 1. Aesthetic Direction & Calibration Dials

Research Workspace is a calm, editorial academic environment for thesis groups and researchers. The manuscript and evidence come first; chrome stays quiet.

| Dial | Setting | What It Means in Practice |
| --- | --- | --- |
| **Design Variance** | **Low (2/10)** | Consistent `rounded-xl` surface geometry, hairline `1px` borders, predictable navigation across every tab. |
| **Motion Intensity** | **Calm (2/10)** | `150–200ms` compositor-only transitions (`opacity`, `transform`, `colors`). Zero decorative bounce/pulse. Full `prefers-reduced-motion` support. |
| **Visual Density** | **Structured Academic (6/10)** | Generous reading measure (`65–75ch`) inside documents; scannable `40–44px` interactive rows in task, library, and resource tables. |

---

## 2. Semantic Color & Surface Tokens

Source of truth: [`src/styles/globals.css`](src/styles/globals.css). Always use semantic Tailwind classes rather than raw light-only colors.

| Role | Semantic Class | Warm Paper (Light) | Warm Paper (Dark) | Usage |
| --- | --- | --- | --- | --- |
| Canvas | `bg-background` | `#F7F5F0` | `#201E1C` | Page backdrop behind cards and lists |
| Primary surface | `bg-card` | `#FFFDF9` | `#2B2825` | Cards, panels, modals, inputs |
| Muted / recessed | `bg-muted` | `#F1EDE6` | `#322E2A` | Filter tracks, table headers, subtle badges |
| Secondary surface | `bg-secondary` | `#EEE8DE` | `#37312C` | Hover fills, secondary buttons |
| Primary text | `text-foreground` | `#282725` | `#F1ECE5` | Headings, titles, primary content |
| Secondary text | `text-secondary-foreground` | `#3D3731` | `#E6DFD7` | Form labels, secondary body copy |
| Muted text | `text-muted-foreground` | `#60564C` | `#CDC3B8` | Captions, timestamps, helper copy |
| Primary action | `bg-primary text-primary-foreground` | `#35485F` / `#FFF` | `#C4D3E5` / `#1B2636` | Primary CTA (max 1 per view) |
| Selected state | `bg-accent text-accent-foreground` | `#E5EBF2` / `#34495F` | `#354252` / `#DCE8F6` | Active tab, selected item, focus tint |
| Hairline divider | `border-border` | `#DED7CC` | `#5A514A` | All structural card/row/header borders |
| Destructive | `text-destructive` / `bg-destructive` | `#D4183D` | `#F28B92` | Delete actions and error states |

**Supported user palettes** (`data-workspace-palette`): `warm` (default), `neutral`, and `contrast` (high-contrast), each supporting Light, Dark, and System appearance via `.dark` on `<html>`.

**Status color discipline:** Reserve emerald/green, amber, and red strictly for genuine data states (completed, in-review/warning, overdue/failed) and **always pair color with explicit text or an icon**—never hue alone.

---

## 3. Typography & Readability Rules

- **UI sans:** `IBM Plex Sans` (`--workspace-font-sans`) with system fallback.
- **Editorial titles:** `Newsreader` (`--workspace-font-serif` / `font-serif`) for workspace/project/document page titles and manuscript headings.
- **Tabular numerals:** Apply `tabular-nums` (or `font-mono tabular-nums`) to all counts, dates, versions, page numbers, and percentages.
- **Type floor:**
  - Page title: `text-2xl`–`text-3xl font-serif font-semibold tracking-tight`
  - Section heading: `text-base`–`text-lg font-semibold`
  - Body / inputs / buttons: `text-sm` (`14px`) to `text-base` (`16px`)
  - Compact metadata / helper labels: **`text-xs` (`12px`) minimum** — never use `text-[9px]`, `text-[10px]`, or `text-[11px]`.
- **Headline wrapping:** Use `text-balance` on display headings to prevent single-word orphans.
- **No all-caps shouting:** Prefer natural sentence case or title case over tiny wide-tracked uppercase labels.

---

## 4. Layout, Elevation & Primitives

- **Single-elevation surfaces:** Use `rounded-xl border border-border bg-card` with subtle dividers (`divide-y divide-border`) inside lists. Do not nest bordered cards inside bordered cards.
- **Consistent radius grammar:**
  - Page containers / modals / cards: `rounded-xl`
  - Inputs / buttons / segmented tabs: `rounded-lg`
  - Inline indicators / compact chips (interactive only): `rounded-md`
  - `rounded-full` is reserved strictly for user avatars, circular icon badges, and small 6–8px status dots—**never** for static metadata pills.
- **Shared primitives (`src/app/components/ui/WorkspacePrimitives.tsx`):**
  - `WorkspaceSectionHeader` — consistent title, count, subtitle, and right-aligned action slot
  - `WorkspaceEmptyState` — distinguishes first-use, filtered-empty, and error states with one clear CTA
  - `FilterSegmentedBar` — accessible `<button>` filter group (`bg-muted p-1 rounded-lg`)
  - `ModalShell` — keyboard-accessible (`Escape` to close), backdrop-dismissible, semantic `bg-card border border-border rounded-xl` dialog shell
  - `InlineMetaRow` — clean unboxed metadata separated by `·`

---

## 5. Accessibility & Interaction Non-Negotiables

1. **Contrast:** Minimum 4.5:1 for normal text and 3:1 for large text/icons in both Light and Dark modes (and High Contrast palette).
2. **Touch targets:** Interactive controls and icon buttons should target `min-h-[40px]` (`44px` on mobile/primary actions) with comfortable spacing (`gap-2`+).
3. **Keyboard & focus:** Use native `<button>`, `<a>`, `<input>`, `<label>`. Never use clickable `<div>` without role/keyboard support. Keep `:focus-visible` ring (`outline: 2px solid var(--ring)`) intact.
4. **Accessible names:** Every icon-only button requires a descriptive `aria-label` (e.g., `"Delete task 'Draft Chapter 2'"`, not `"Delete"`).
5. **Motion:** Respect `prefers-reduced-motion: reduce` globally (`src/styles/globals.css`).

---

## 6. Explicit Anti-Slop Ban List

- **No raw light-only utilities** in components: `bg-white`, `bg-gray-*`, `text-gray-*`, `border-gray-*`, `hover:bg-gray-*`.
- **No generic AI indigo/purple accents**: avoid `bg-indigo-*`, `text-indigo-*`, `border-indigo-*`, `ring-indigo-*` (use `primary` / `accent` tokens).
- **No sub-12px micro-text**: avoid `text-[9px]`, `text-[10px]`, `text-[11px]`.
- **No static metadata pill soup**: render tags, categories, dates, and status labels as quiet inline text with `·` separators or a subtle 6px indicator dot + text.
- **No thick left accent stripes** (`border-l-4` / `border-l-2` callout bars).
- **No pulsing decorative dots** (`animate-pulse` status dots on static headers/cards).
- **No fake telemetry or invented scores**: never display fabricated scores, latency badges, or placeholder counts.

---

## 7. Automated Verification

Run before shipping any UI change:

```bash
node scripts/design-audit.mjs
node --test tests/*.test.mjs
npm run lint && npm run build
```
