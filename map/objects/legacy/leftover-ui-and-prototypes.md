---
type: object
cluster: legacy
universe: leftover
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Verified unreferenced components, data files, and starter artifacts not reachable from src/main.tsx
entity: src/app/components/HomePage.v1.tsx
---

# Leftover UI and Prototypes

Files still present under `src/app/` that are **not reachable** from `src/main.tsx` (verified via static import trace at commit `c17bb68`).

## Why this shape

As the Figma Make prototype evolved into Research Workspace, earlier UI shells, mock document viewers, and a static HTML/JS starter were left on disk rather than deleted. Grouping them on one `leftover` card prevents agents from editing dead code when they meant to edit the live equivalent.

## Shape

Unreferenced files verified at commit `c17bb68`:

- **Superseded starter & shell:**
  - `src/app/index.html`, `src/app/script.js`, `src/app/styles.css` (live Vite entry is root `index.html` → `src/main.tsx`)
  - `src/app/components/HomePage.v1.tsx` (live page is `HomePage.tsx`)
  - `src/app/components/RadialActionButton.tsx` (namesake of the Figma Make project name; unused in live routes)
  - `src/app/components/TopNav.tsx` (replaced by header + `Sidebar.tsx` in `RootLayout.tsx`)
  - `src/app/lib/userState.ts` (synchronous `localStorage` `userId` reader; replaced by `useAuth()` in `useWorkspaceRecord.ts`)
- **Unreferenced document/card components:**
  - `src/app/components/DocumentCard.tsx`, `DocumentLibrary.tsx`, `DocumentPreviewPanel.tsx`, `DocumentViewer.tsx`
  - `src/app/components/EmptyState.tsx`, `ImageModal.tsx`, `ImageViewer.tsx`
  - `src/app/components/ProjectCard.tsx`, `ProjectSkeletonCard.tsx`, `SearchPanel.tsx`, `SkeletonCard.tsx`, `StatsBar.tsx`
  - `src/app/components/UploadModal.tsx` (`ResourcesTab.tsx:121` uses a local `uploadModalOpen` boolean, not this file)
- **Unreferenced data & doc files:**
  - `src/app/data/documents.ts` (not imported by live app; check before deleting in case referenced by docs/tests)
  - `src/app/Attributions.md` (root also holds `ATTRIBUTIONS.md`)

Citations: `src/main.tsx:1-10`, `src/app/routes.ts:1-37`, `src/app/components/ResourcesTab.tsx:121`, `src/app/lib/userState.ts:1-20`

## Connected to

- **owns:** nothing in the running app
- **owned-by:** historical Figma Make iterations
- **joins:** none at runtime
- **looks-like-but-is-not:** `src/app/components/PersonalLibrary.tsx` (live `/library`), `src/app/components/HomePage.tsx` (live `/`), `index.html` (live Vite entry)

## If you change this

- **Hits:** nothing reachable from `src/main.tsx` (check `pnpm exec tsc --noEmit` because TypeScript may still type-check unused files)
- **Does not hit:** live runtime behavior or deployed `make-server-a01f8da9`

## Surfaces

| Surface | Role |
| --- | --- |
| TypeScript compiler | may still include these files during `tsc --noEmit` |
| Runtime bundle (`vite build`) | excluded via module graph from `src/main.tsx` |

## See

- Entry point: [src/main.tsx](../../../src/main.tsx)
- Router: [src/app/routes.ts](../../../src/app/routes.ts)
- Leftover helper: [src/app/lib/userState.ts](../../../src/app/lib/userState.ts)
