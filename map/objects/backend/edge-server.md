---
type: object
cluster: backend
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Hono Edge Function deployed as make-server-a01f8da9 on btwakgxtgvaxcfuxefrf
entity: supabase/functions/server/index.tsx
---

# Edge Server (`make-server-a01f8da9`)

Hono-on-Deno Supabase Edge Function in `supabase/functions/server/index.tsx`, deployed under the slug **`make-server-a01f8da9`** on project `btwakgxtgvaxcfuxefrf`.

## Why this shape

All workspace KV and private paper-file operations run server-side with `SUPABASE_SERVICE_ROLE_KEY` (`supabase/functions/server/index.tsx:18`) so browsers never hold service credentials or receive direct Storage URLs. The internal route prefix `/make-server-a01f8da9` matches the deployed function slug; `server/` is only the source directory name.

## Shape

- CORS allows `*` origin, headers `Content-Type`, `Authorization`, `apikey`, methods `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS` (`supabase/functions/server/index.tsx:9-15`).
- Auth middleware on `/make-server-a01f8da9/*` extracts the Bearer JWT and verifies it via `storage().auth.getUser(token)` (`supabase/functions/server/index.tsx:24-31`).
- Deployed gateway setting on `btwakgxtgvaxcfuxefrf` is `verify_jwt: true` (so unauthenticated requests—including `/health`—are stopped by the Supabase gateway with `401`).
- Routes (`supabase/functions/server/index.tsx`):
  - `GET /make-server-a01f8da9/health` (`:22`)
  - `GET /make-server-a01f8da9/kv/:key` (`:59-66`) — `Cache-Control: no-store`; runs `cleanPaperRecord` for `paper:` keys
  - `PUT /make-server-a01f8da9/kv/:key` (`:69-77`) — runs `cleanPaperRecord` for `paper:` keys
  - `POST /make-server-a01f8da9/files` (`:86-119`) — validates PDF/DOCX/PPTX, ≤20 MB, `%PDF-` magic header, uploads to `research-private-uploads`
  - `GET /make-server-a01f8da9/files/:id` (`:121-139`) — lists owner folder, verifies UUID filename, streams with `private, no-store` and `nosniff`
  - `POST /make-server-a01f8da9/activity/:projectId` (`:142-162`) — prepends entry, caps at 200
  - `GET /make-server-a01f8da9/activity/:projectId` (`:165-174`)
- `workspaceKey()` allowlist regex (`supabase/functions/server/index.tsx:33-38`):
  `/^(projects:user-created|library:(items|categories)|(tasks|resources|inbox|paper|comments):[0-9]+)$/`
  (accepts legacy `${owner}:` prefix only if it matches the authenticated user ID).

Citations: `supabase/functions/server/index.tsx:9-176`

## Connected to

- **owns:** server-side authorization, KV key allowlist, private Storage access, and `cleanPaperRecord` stripping
- **owned-by:** Supabase project `btwakgxtgvaxcfuxefrf` (`Design Radial Action Button (Copy)`)
- **joins:** [KV Store](kv-store.md), [Supabase Client](supabase-client.md), [Private File Version](../papers/private-file-version.md)
- **looks-like-but-is-not:** `/functions/v1/make-server-a01f8da9/server/...` (`server` is not part of the public URL)

## If you change this

- **Hits:** `src/app/utils/api.ts` callers, `useWorkspaceRecord` key suffixes, and live Edge Function deployment (changes are not live until deployed with `supabase functions deploy make-server-a01f8da9`)
- **Does not hit:** `src/app/utils/researchImport.ts` offline tests or `src/app/utils/referenceChecks.ts` (which calls public Crossref/DataCite/DNS/Wayback APIs directly from the browser)

## Surfaces

| Surface | Role |
| --- | --- |
| `src/app/utils/api.ts` | sole frontend caller via `Bearer <access_token>` |
| Supabase CLI (`--use-api`) | stages `supabase/functions/server` as `make-server-a01f8da9` with `index.tsx` entrypoint |

## See

- Source: [supabase/functions/server/index.tsx](../../../supabase/functions/server/index.tsx)
- Deploy flow: [edge-function-deploy](../../processes/edge-function-deploy.md)
