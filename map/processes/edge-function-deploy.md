---
type: process
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Staging supabase/functions/server/ as make-server-a01f8da9 and deploying via Supabase CLI --use-api
consumes:
  - ../objects/backend/edge-server.md
  - ../objects/backend/kv-store.md
produces:
  - ../objects/backend/edge-server.md
---

# edge-function-deploy

Deploys `supabase/functions/server/{index.tsx,kv_store.tsx}` as the live **`make-server-a01f8da9`** Edge Function on Supabase project **`btwakgxtgvaxcfuxefrf`** without Docker.

## Input → Movement → Output

The two source files under `supabase/functions/server/` are copied into a temporary staging directory under `supabase/functions/make-server-a01f8da9/` alongside a `supabase/config.toml` declaring the `.tsx` entrypoint and `verify_jwt`. Running `supabase functions deploy --use-api` bundles and publishes the function to production, verified via `functions list` and a live `OPTIONS` CORS preflight probe.

## Why this shape

This repo stores the source under `supabase/functions/server/` with an `index.tsx` entrypoint and no committed `supabase/config.toml`. The Supabase CLI defaults to `index.ts` and deploys by directory name, so staging under `make-server-a01f8da9/` with explicit `entrypoint = "./functions/make-server-a01f8da9/index.tsx"` avoids `404`/entrypoint failures.

## Steps

1. Copy `supabase/functions/server/index.tsx` and `kv_store.tsx` into `<stage>/supabase/functions/make-server-a01f8da9/`.
2. Write `<stage>/supabase/config.toml`:
   ```toml
   [functions.make-server-a01f8da9]
   entrypoint = "./functions/make-server-a01f8da9/index.tsx"
   verify_jwt = true
   ```
   (`verify_jwt = true` matches the live project setting on `btwakgxtgvaxcfuxefrf`.)
3. Deploy via API (no Docker required):
   `npx.cmd -y supabase functions deploy make-server-a01f8da9 --remote=btwakgxtgvaxcfuxefrf --workdir "<stage>" --use-api`
   (On Windows, use `npx.cmd` instead of `npx`; in non-interactive/agent runs add `--yes` only after user confirmation.)
4. Verify with `npx.cmd -y supabase functions list --remote=btwakgxtgvaxcfuxefrf` (confirm `status: ACTIVE`, incremented `version`, and `entrypoint_path` ending in `make-server-a01f8da9/index.tsx`).
5. Probe `OPTIONS https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/make-server-a01f8da9/kv/projects:user-created` with `Access-Control-Request-Method: PUT` — expect `204` from `supabase-edge-runtime` with `x-deno-execution-id`. (Unauthenticated `GET /health` returns `401` while `verify_jwt = true`.)

## If you change this

- **Hits:** live hosted Edge Function on `btwakgxtgvaxcfuxefrf` (affects all signed-in clients immediately)
- **Does not hit:** frontend build (`vite build`) or `src/app/lib/supabase.ts` URL (no frontend URL change needed)

## Surfaces

| Surface | Role |
| --- | --- |
| Supabase CLI (`--use-api`) | uploads and bundles the Edge Function without Docker |
| Hosted project `btwakgxtgvaxcfuxefrf` | serves `/functions/v1/make-server-a01f8da9/*` |

## See

- Objects: [edge-server](../objects/backend/edge-server.md), [kv-store](../objects/backend/kv-store.md)
- Source: [supabase/functions/server/index.tsx](../../supabase/functions/server/index.tsx)
- Docs: [README.md](../../README.md)
