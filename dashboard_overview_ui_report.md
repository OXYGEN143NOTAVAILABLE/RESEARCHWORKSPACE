# Dashboard & Project Overview UI Audit, Research & Redesign Report

**Project:** Research Workspace  
**Scope:** Workspace Dashboard (`/` — `HomePage.tsx`), Project Workspace Header & Overview (`/project/:id` — `ProjectWorkspace.tsx`), and deep-link view wiring (`YourPaperTab.tsx`, `manuscriptComposition.ts`)

---

## 1. Executive Summary

Following an audit of our existing Workspace Dashboard and Project Overview against international enterprise SaaS and academic research systems, we redesigned both entry surfaces around a unified executive operating-console layout. The update replaces hardcoded light-mode surfaces and noisy status pills with semantic light/dark design tokens, adds a scannable 4-metric vitals strip and an asymmetric two-column operational layout, surfaces direct paths into Unified Manuscript and Research AI, and fixes two runtime/layout defects discovered during live browser verification.

---

## 2. International Benchmark Research

We evaluated layout, information hierarchy, density, accessibility, and localization patterns across seven widely adopted international platforms: **Linear, Stripe, Vercel, IBM Carbon, Overleaf, Notion, and GitHub**.

| Benchmark Pattern | Industry Reference | Design Principle Applied |
| --- | --- | --- |
| **5-Second Executive Vitals Strip** | Stripe, Vercel, IBM Carbon | Place 4 high-signal KPIs in a single hairline-divided horizontal strip (`tabular-nums`, metric value + contextual subtitle) at the top of the workspace so status is legible without scrolling. |
| **Asymmetric 2-Column Operating Console (~62% / ~38%)** | Linear, GitHub, Overleaf | Keep active operational work (active manuscript resume, recent chapters, filterable task queue, project directory) in the primary left column; isolate reference context (project brief, provenance, collaborators, research toolkit, activity log) in a dedicated right rail. |
| **Zero-Pill Metadata & Quiet Chrome** | Linear, Stripe, Notion | Avoid decorative row dots, pastel `rounded-full` status pills, and nested cards. Communicate status and priority with concise explicit text labels paired with semantic text tone (WCAG AA compliant in light and dark themes, never color-only). |
| **Single Focal Call-to-Action** | Overleaf, Stripe | Anchor each primary view with one dominant action (`Continue writing` / `New project`) supported by quiet secondary shortcuts (`Unified Manuscript`, `Ask Research AI`, `Overview`). |
| **Dark-Mode Parity & Internationalization** | GitHub, IBM Carbon | Use semantic surface/border/text CSS variables (`bg-background`, `bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`) rather than hardcoded light-only Tailwind grays, and format dates with `Intl.DateTimeFormat(undefined, ...)` so dates adapt automatically to the user's locale. |

---

## 3. Verified Audit Findings (Before Redesign)

Direct code inspection of `src/app/components/HomePage.tsx` and `src/app/components/ProjectWorkspace.tsx` identified the following concrete issues:

### Dashboard (`HomePage.tsx`)
- **Broken dark-mode parity:** Multiple surfaces used hardcoded light-only utilities (`bg-white`, `border-gray-200`, `text-gray-900`, `bg-gray-50/80`), creating jarring white panels and low contrast when dark theme was enabled.
- **No workspace-level executive summary:** Users could not see total active projects, open/high-priority tasks, or items awaiting review at a glance.
- **Unfiltered task list & missing tool navigation:** Tasks had no quick priority/review filter, and core research tools (Personal Library / Paper Scraper, Reference Checker, Research AI, Research Commons) were not accessible from the dashboard context rail.
- **Hardcoded locale:** Date formatting explicitly passed `'en-US'` instead of respecting the browser's international locale.

### Project Header & Overview (`ProjectWorkspace.tsx`)
- **Hardcoded light-mode header chrome:** Breadcrumb switcher (`text-gray-800`), main project `<h1>` (`text-gray-900`), metadata (`text-gray-400`), status pill (`bg-green-100 text-green-700`), team avatars (`bg-indigo-100 text-indigo-700`), delete confirmation (`bg-red-50`), and error/not-found fallback (`bg-gray-50`) broke dark mode.
- **Duplicate metadata:** `project.field` was rendered twice in the header (inline beside the status pill and again directly above `<h1>`).
- **Tinted hero + flat equal-width panels:** `OverviewTab` placed a solid `bg-accent` hero above 4 stats, two equal 50/50 cards, and a full-width activity block, omitting a structured Project Brief / provenance panel, collaborator roster, stale-manuscript status, and direct shortcuts to Unified Manuscript or Research AI.
- **Pill-heavy task rows:** Open task rows rendered `rounded-full bg-accent` status badges instead of clean typographic status/priority indicators.

---

## 4. Changes Implemented

### 1. Workspace Dashboard — `src/app/components/HomePage.tsx`
- **Executive Vitals Strip (`ExecutiveMetricsStrip`):** Added a 4-column hairline-divided KPI bar (`Active projects`, `Open tasks`, `Awaiting review`, `Workspace status`) using `tabular-nums` and contextual subtitles.
- **Asymmetric 2-Column Console (`lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]`):**
  - **Left operational canvas:**
    - `ActiveManuscriptBanner`: Single-elevation card highlighting the active project, latest saved chapter version, primary `Continue writing` CTA, secondary `Overview` link, and a 3-column strip of recently edited chapters.
    - `OpenTasksQueue`: Interactive `All | High | Review` instant filter across project tasks with semantic status icons and zero-pill priority labels.
    - `ProjectsDirectoryCard`: Compact project directory with semantic status text, task ratio, and inline progress bar / imported baseline label.
  - **Right context rail:**
    - `ResearchToolkitRail`: Direct links to Personal Library (Paper Scraper), Reference Checker, Research AI (routed to the active project's AI tab), and Research Commons.
    - `RecentActivityRail`: Compact chronological activity feed across projects.
- **Theme & Locale Fixes:** Migrated all surfaces to semantic tokens (`bg-background`, `bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`) and replaced hardcoded `'en-US'` formatting with `Intl.DateTimeFormat(undefined, ...)`.

### 2. Project Header & Overview — `src/app/components/ProjectWorkspace.tsx`
- **Clean Semantic Project Header:**
  - Removed all hardcoded light-only grays/greens/indigos/reds from the breadcrumb bar, project switcher, `<h1>`, avatar stack, delete confirmation, and not-found fallback.
  - Eliminated duplicate `project.field` display and replaced the `rounded-full` status pill with a single unboxed editorial metadata kicker (`{field} · {status} · {members} · Imported {date}`).
- **Asymmetric 2-Column `OverviewTab`:**
  - **4-Metric Executive Vitals Strip:** Displays `Manuscript sections` (including live amber warning when a saved Unified Manuscript composition is stale), `Tasks completed` (highlighting items awaiting review), `Open comments` (with inline retry on error), and `Project progress`.
  - **Left operational column:** Active Manuscript focal card with `Continue writing` CTA plus quick shortcuts to **Unified Manuscript** (`/project/:id?tab=paper&view=manuscript`) and **Ask Research AI** (`/project/:id?tab=ai`), followed by compact **Manuscript sections** (with source page spans when mapped) and **Open tasks** lists (zero pills).
  - **Right contextual rail (`<aside aria-label="Project details">`):** Structured **Project brief** (`<dl>` covering description, status, discipline, completion bar, milestone, and import provenance with locale-aware dates), **Collaborators** roster with lead indicator, and **Recent activity** timeline.

### 3. Deep-Link Support & Defensive Integrity
- **`src/app/components/YourPaperTab.tsx`:** Wired `initialView?: 'chapters' | 'manuscript'` into `viewMode` state with synchronization effect so Overview's `Unified Manuscript` shortcut opens directly into the manuscript assembly studio.
- **`src/app/utils/manuscriptComposition.ts`:** Hardened `isCompositionStale` to guard `!Array.isArray(latestComposition.includedSections)` so malformed or legacy KV records never throw a runtime `TypeError` on `OverviewTab` or `YourPaperTab`.

---

## 5. Verification & Defects Caught During Live Testing

All checks below were executed **after the final code edit**:

1. **Automated Unit Tests (`npx --yes tsx --test tests/*.test.mjs`):**
   - **Result:** Passed — **42 pass, 0 fail**, 3 skipped (pre-existing optional PGlite / QA seed integration tests requiring external DB env vars).
2. **Type Checking (`lint_applet` / `tsc --noEmit`):**
   - **Result:** Passed with 0 errors.
3. **Production Build (`compile_applet` / Vite build):**
   - **Result:** Passed with 0 errors.
4. **Live Headless Chromium Verification (`playwright-cli`, Chromium):**
   - Verified rendered views at desktop (`1440×900` Light Mode & Dark Mode) and mobile (`390×844` Light Mode) using mocked Playwright route interception against `http://localhost:3000` (without modifying production auth code).
   - **Console Errors:** 0 errors, 0 warnings across all final captures.
   - **Two defects caught & fixed during visual verification:**
     1. *Runtime crash on legacy composition metadata:* `isCompositionStale` threw `TypeError: Cannot read properties of undefined (reading 'map')` when `includedSections` was absent. Fixed defensively in `src/app/utils/manuscriptComposition.ts`.
     2. *Mobile Dashboard title wrap bug (`390×844`):* `ActiveManuscriptBanner` used `flex-wrap` without `flex-col` on narrow viewports, squeezing the project title beside the CTA buttons. Fixed with `flex-col gap-4 sm:flex-row` in `src/app/components/HomePage.tsx` and re-verified cleanly at `390×844`.

---

## 6. GitHub Commit & Push Status

The AI Studio workspace container (`/app/applet`) is not initialized as a local `.git` repository (`git status` returns `fatal: not a git repository`), so local `git commit` / `git push` CLI commands cannot run inside the container. Use the inline **GitHub** action button in AI Studio to commit and push all changes and this report directly to `OXYGEN143NOTAVAILABLE/RESEARCHWORKSPACE`.
