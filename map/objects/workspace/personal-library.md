---
type: object
cluster: workspace
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Account-scoped personal library items and categories (/library)
entity: src/app/components/PersonalLibrary.tsx
---

# Personal Library

Cross-project shelf of saved links and file references at `/library`, stored under account-level keys `library:items` and `library:categories`.

## Why this shape

Library items are scoped to the account rather than a single project so researchers can bookmark and link items across multiple projects (`linkedProjectIds`). Categories carry their own KV key so custom categories persist independently of item mutations.

## Shape

- Lazy route `/library` → `PersonalLibrary` (`src/app/routes.ts:31`).
- State hooks: `useLibraryItems()` (`library:items`, default `[]`) and `useLibraryCategories()` (`library:categories`, default `defaultCategories`) (`src/app/context/AppStore.ts:29-30`).
- `QuickSaveBar` saves links or uploads PDF, DOCX, and PPTX through the private `/files` endpoint. New file records store an opaque `fileId`; legacy metadata-only entries remain visible but cannot download. The item menu links or unlinks the item from account-owned projects without copying it.
- Color styles map over `CatColorKey` (`blue`, `violet`, `green`, `teal`, `amber`, `rose`, `slate`) (`src/app/components/PersonalLibrary.tsx:21-35`).

Citations: `src/app/routes.ts:31`, `src/app/context/AppStore.ts:29-30`, `src/app/components/PersonalLibrary.tsx:21-120`

## Connected to

- **owns:** saved references and custom library categories
- **owned-by:** [Workspace Record](workspace-record.md) (`library:items`, `library:categories`)
- **joins:** [Project](project.md) (via `linkedProjectIds`)
- **looks-like-but-is-not:** `src/app/components/DocumentLibrary.tsx` (unreferenced legacy library view; see [Leftover UI and Prototypes](../legacy/leftover-ui-and-prototypes.md))

## If you change this

- **Hits:** `PersonalLibrary`, `src/app/data/library.ts`, and `workspaceKey()` allowlist if the `library:*` key pattern changes
- **Also check:** the shared private `/files` routes if changing upload or download behavior. Linking a library item does not modify `paper:${id}` or `resources:${id}`.

## Surfaces

| Surface | Role |
| --- | --- |
| `PersonalLibrary` | reads/writes library items and categories; links items to projects |
| `Sidebar` | links directly to `/library` |

## See

- Source: [src/app/components/PersonalLibrary.tsx](../../../src/app/components/PersonalLibrary.tsx)
- Source: [src/app/data/library.ts](../../../src/app/data/library.ts)
