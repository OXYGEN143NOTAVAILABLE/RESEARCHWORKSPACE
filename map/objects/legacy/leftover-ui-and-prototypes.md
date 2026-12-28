---
type: object
cluster: legacy
universe: leftover
status: verified
verified_at: 2026-12-28
verified_commit: fc9e89d
description: Historical record of unreferenced legacy Figma Make prototype files removed from src/app/ and src/styles/
entity: src/main.tsx
---

# Leftover UI and Prototypes (Removed)

Unreferenced files previously left under `src/app/`, `src/styles/`, and the repo root were verified unreachable from `src/main.tsx` and deleted during the collaboration & dark-mode polish cleanup.

## Removed files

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
  - `src/app/components/UploadModal.tsx`, `src/app/components/figma/ImageWithFallback.tsx`
- **Unreferenced data, stylesheet & doc files:**
  - `src/app/data/activity.ts`, `src/app/data/documentContent.ts`, `src/app/data/documents.ts`
  - `default_shadcn_theme.css`, `src/styles/fonts.css`, `src/styles/tailwind.css`, `src/styles/theme.css`
  - `src/app/Attributions.md` (root still holds `ATTRIBUTIONS.md`)

Citations: `src/main.tsx:1-10`, `src/app/routes.ts:1-42`, `src/app/components/ResourcesTab.tsx`

## Connected to

- **owns:** nothing in the running app
- **owned-by:** historical Figma Make iterations (cleaned up)
- **joins:** none at runtime
- **looks-like-but-is-not:** `src/app/components/PersonalLibrary.tsx` (live `/library`), `src/app/components/HomePage.tsx` (live `/`), `index.html` (live Vite entry)

## Surfaces

| Surface | Role |
| --- | --- |
| Live UI primitives (`src/app/components/ui/`) | Retained intentionally as the shared shadcn/Radix primitive library |
| Runtime bundle (`vite build`) | Only live modules reachable from `src/main.tsx` |

## See

- Entry point: [src/main.tsx](../../../src/main.tsx)
- Router: [src/app/routes.ts](../../../src/app/routes.ts)
