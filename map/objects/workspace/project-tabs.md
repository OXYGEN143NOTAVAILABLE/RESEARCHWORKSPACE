---
type: object
cluster: workspace
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Tasks, Resources, Inbox, and Activity project tabs and their KV-backed hooks
entity: src/app/components/ProjectWorkspace.tsx
---

# Project Tabs

The four non-paper operational tabs inside `ProjectWorkspace`: **Tasks**, **Resources**, **Inbox**, and **Activity**, each keyed by numeric `projectId`.

## Why this shape

Separating each tab into its own account-scoped KV key (`tasks:${id}`, `resources:${id}`, `inbox:${id}`, `activity:${id}`) keeps per-tab saves small and independent, matching the server's `workspaceKey()` allowlist (`supabase/functions/server/index.tsx:36`) and dedicated activity routes (`supabase/functions/server/index.tsx:142-174`).

## Shape

- Tab registry lives in `navTabs` (`src/app/components/ProjectWorkspace.tsx:21-28`).
- `TasksTab` ↔ `useTasks(id)` (`src/app/context/AppStore.ts:25`) ↔ `src/app/data/tasks.ts`.
- `ResourcesTab` ↔ `useResources(id)` (`src/app/context/AppStore.ts:26`) ↔ `src/app/data/resources.ts`.
- `InboxTab` ↔ `useInboxItems(id)` (`src/app/context/AppStore.ts:27`) ↔ `src/app/data/inbox.ts`.
- `ActivityTab` ↔ `getActivity(projectId)` / `logActivity(projectId, entry)` (`src/app/utils/api.ts:82-94`) ↔ `/activity/:projectId` (capped to 200 entries on the server at `supabase/functions/server/index.tsx:157`).
- Note: `ResourcesTab.tsx` has a local `uploadModalOpen` dialog state (`src/app/components/ResourcesTab.tsx:121`); it does **not** import the leftover `src/app/components/UploadModal.tsx` component.

Citations: `src/app/components/ProjectWorkspace.tsx:21-28`, `src/app/context/AppStore.ts:25-27`, `src/app/utils/api.ts:82-94`, `supabase/functions/server/index.tsx:142-174`

## Connected to

- **owns:** per-project task, resource, inbox, and activity feeds
- **owned-by:** [Project](project.md)
- **joins:** [Workspace Record](workspace-record.md), [Edge Server](../backend/edge-server.md)
- **looks-like-but-is-not:** `src/app/components/UploadModal.tsx` (unreferenced component; see [Leftover UI and Prototypes](../legacy/leftover-ui-and-prototypes.md))

## If you change this

- **Hits:** `ProjectWorkspace` overview counts (`OverviewTab` reads `useTasks`, `usePaperSections`, `usePaperComments`, and `getActivity` at `src/app/components/ProjectWorkspace.tsx:54-75`) and `workspaceKey()` if a new KV prefix is added
- **Does not hit:** `research-private-uploads` storage or `cleanPaperRecord`

## Surfaces

| Surface | Role |
| --- | --- |
| `ProjectWorkspace` (`OverviewTab`) | summarizes tasks done, open comments, recent activity |
| `TasksTab`, `ResourcesTab`, `InboxTab` | read/write via `AppStore.ts` hooks |
| `ActivityTab` | reads/logs via `api.ts` `/activity/:projectId` |

## See

- Source: [src/app/components/ProjectWorkspace.tsx](../../../src/app/components/ProjectWorkspace.tsx)
- Source: [src/app/components/TasksTab.tsx](../../../src/app/components/TasksTab.tsx)
- Source: [src/app/components/ResourcesTab.tsx](../../../src/app/components/ResourcesTab.tsx)
- Source: [src/app/components/InboxTab.tsx](../../../src/app/components/InboxTab.tsx)
- Source: [src/app/components/ActivityTab.tsx](../../../src/app/components/ActivityTab.tsx)
