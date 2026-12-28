---
type: process
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Hydrating and writing account-scoped JSON records through useWorkspaceRecord and /kv/:key
consumes:
  - ../objects/workspace/auth-session.md
  - ../objects/backend/supabase-client.md
produces:
  - ../objects/workspace/workspace-record.md
  - ../objects/backend/kv-store.md
---

# workspace-kv-sync

Reads and writes account-scoped JSON workspace records via `useWorkspaceRecord` → `api.ts` → `make-server-a01f8da9/kv/:key` → `kv_store_a01f8da9`.

## Input → Movement → Output

A React component subscribes to a record suffix (for example `projects:user-created` or `tasks:123`). `useWorkspaceRecord` hydrates once per `${user.id}:${suffix}` key, serializes saves through a promise queue, and sends them through `api.ts` to the Edge Function, which validates the key regex and prefixes it with the authenticated user ID before calling `kv.get` / `kv.set`. The output is an updated in-memory snapshot and persisted JSONB row.

## Why this shape

Serializing writes inside `makeRecord` avoids concurrent read-modify-write races within the browser (`src/app/context/useWorkspaceRecord.ts:38-49`), while re-deriving `${owner}:` from `auth.getUser(token)` on the server makes cross-account reads or writes impossible even if a client tampers with the key parameter (`supabase/functions/server/index.tsx:33-38`).

## Steps

1. Component calls a domain hook (`useProjects()` or an `AppStore.ts` hook), which passes `suffix` to `useWorkspaceRecord` (`src/app/context/useWorkspaceRecord.ts:55-63`).
2. `hydrate()` invokes `readKV<T>(key)` (`src/app/utils/api.ts:32-35`), which splits `owner:suffix` and sends `GET /kv/<encoded-suffix>` with `expectedOwner`.
3. `save(updater)` chains onto `writes`, awaits `hydrate()`, computes the next value, and calls `writeKV(key, value)` (`src/app/context/useWorkspaceRecord.ts:38-49`).
4. Edge Function middleware validates the Bearer JWT and sets `userId` (`supabase/functions/server/index.tsx:24-31`).
5. `workspaceKey(owner, key)` validates against the allowed regex and strips any matching legacy `${owner}:` prefix (`supabase/functions/server/index.tsx:33-38`).
6. For `paper:` keys, `cleanPaperRecord()` strips `storagePath` and internal file URLs on both `GET` and `PUT` (`supabase/functions/server/index.tsx:43-57,65,75`).
7. `kv.get` / `kv.set` reads or upserts `kv_store_a01f8da9` (`supabase/functions/server/kv_store.tsx:21-40`).

## If you change this

- **Hits:** adding a new KV suffix requires updating both `AppStore.ts` (or `ProjectsContext.tsx`) AND the `workspaceKey()` regex in `supabase/functions/server/index.tsx:36`
- **Does not hit:** `/activity/:projectId` (uses dedicated handlers) or `/files` binary uploads

## Surfaces

| Surface | Role |
| --- | --- |
| Frontend (`useWorkspaceRecord`, `api.ts`) | caches snapshots and serializes writes |
| Edge Server (`make-server-a01f8da9`) | verifies JWT, allowlists key, cleans paper records |
| Postgres (`kv_store_a01f8da9`) | stores owner-prefixed JSONB rows |

## See

- Objects: [workspace-record](../objects/workspace/workspace-record.md), [edge-server](../objects/backend/edge-server.md), [kv-store](../objects/backend/kv-store.md)
- Source: [src/app/context/useWorkspaceRecord.ts](../../src/app/context/useWorkspaceRecord.ts), [supabase/functions/server/index.tsx](../../supabase/functions/server/index.tsx)
