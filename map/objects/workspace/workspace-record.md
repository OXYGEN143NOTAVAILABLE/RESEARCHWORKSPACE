---
type: object
cluster: workspace
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Account-scoped cached KV record hook (useWorkspaceRecord) and AppStore accessors
entity: src/app/context/useWorkspaceRecord.ts
---

# Workspace Record

Client-side `useSyncExternalStore` cache and serialized write queue (`useWorkspaceRecord`) backing all account-scoped KV records, exposed through domain hooks in `AppStore.ts`.

## Why this shape

Multiple tabs and components read and mutate the same record (for example `tasks:${id}` or `paper:${id}`). Serializing writes through a promise chain (`writes`) prevents lost updates and keeps the queue usable after a failed write while still rejecting the caller's promise (`src/app/context/useWorkspaceRecord.ts:38-49`). Prefixing cache keys with `${user.id}:${suffix}` prevents cross-account leakage within one browser session.

## Shape

- Snapshot states: `'loading' | 'ready' | 'error'` (`src/app/context/useWorkspaceRecord.ts:7`).
- In-memory module map `records` keyed by `${user.id}:${suffix}` or `disabled:${suffix}` (`src/app/context/useWorkspaceRecord.ts:53-63`).
- Calls `readKV<T>(key)` on `hydrate()` and `writeKV(key, value)` inside `save(updater)` (`src/app/context/useWorkspaceRecord.ts:18-45`).
- Domain hooks in `src/app/context/AppStore.ts:25-31`:
  - `useTasks(id)` → `tasks:${id}`
  - `useResources(id)` → `resources:${id}`
  - `useInboxItems(id)` → `inbox:${id}`
  - `usePaperSections(id)` → `paper:${id}` (or `null` when `!id`)
  - `useLibraryItems()` → `library:items`
  - `useLibraryCategories()` → `library:categories`
  - `usePaperComments(id)` → `comments:${id}`
- `AppStore.ts` also injects the `Plus Jakarta Sans` stylesheet link (`src/app/context/AppStore.ts:4-11`) and owns a legacy `useDarkMode` / `localStorage['darkMode']` toggle (`src/app/context/AppStore.ts:34-59`) separate from `APPEARANCE_KEY` (`src/app/utils/appearance.ts:1`).

Citations: `src/app/context/useWorkspaceRecord.ts:6-70`, `src/app/context/AppStore.ts:4-59`

## Connected to

- **owns:** client-side record caching, hydration state, and serialized saves
- **owned-by:** [Auth Session](auth-session.md) (scopes `user.id`)
- **joins:** [KV Store](../backend/kv-store.md), [Edge Server](../backend/edge-server.md)
- **looks-like-but-is-not:** Activity logs (`getActivity` / `logActivity` in `src/app/utils/api.ts:82-94` bypass `useWorkspaceRecord` and call `/activity/:projectId` directly)

## If you change this

- **Hits:** every hook in `AppStore.ts`, `useProjects()`, and the server allowlist regex in `workspaceKey()` (`supabase/functions/server/index.tsx:33-38`)
- **Does not hit:** `research-private-uploads` Storage objects or `/files` endpoints

## Surfaces

| Surface | Role |
| --- | --- |
| `ProjectsContext` | wraps `projects:user-created` via `useWorkspaceRecord` |
| `ProjectWorkspace`, `YourPaperTab`, `PaperWorkspace`, `TasksTab`, `ResourcesTab`, `InboxTab`, `PersonalLibrary` | read and mutate domain records via `AppStore.ts` hooks |

## See

- Source: [src/app/context/useWorkspaceRecord.ts](../../../src/app/context/useWorkspaceRecord.ts)
- Source: [src/app/context/AppStore.ts](../../../src/app/context/AppStore.ts)
