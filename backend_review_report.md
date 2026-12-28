# Research Workspace — Extensive Backend Review Report

> **Scope & Audit Rules**
> - **Read-only audit**: No backend code, SQL migrations, or client API files were modified for this report.
> - **Evidence standard**: Every finding below is verified directly from inspected repository files with exact paths and line numbers. Items that depend on live Supabase infrastructure (applied migrations, deployed Edge Function version, configured secrets, live storage buckets) are explicitly listed under **Unverified / Unknown Runtime State**.

---

## 1. Inspected Backend Inventory

| Layer | Files Inspected | Role |
| --- | --- | --- |
| Edge Function entry & routes | `supabase/functions/server/index.tsx` (405 lines) | Hono server (`make-server-a01f8da9`), auth middleware, KV, files, invites, mentions, activity, AI, Drive config |
| KV data access | `supabase/functions/server/kv_store.tsx` (87 lines) | PostgREST wrapper over `public.kv_store_a01f8da9` |
| AI provider proxy | `supabase/functions/server/assistant.ts` (62 lines) | OpenAI / Anthropic / Gemini fetch adapter & daily slot gate |
| Comment merge & validation | `supabase/functions/server/paper-comments.ts` (43 lines) | Server-authoritative comment authorship & anchor validation |
| Collaboration helpers | `supabase/functions/server/collaboration-helpers.ts` (23 lines) | Teammate initials & multi-name `@mention` matcher |
| Supabase CLI config | `supabase/config.toml` (6 lines) | Function entrypoint and `verify_jwt = true` |
| SQL migrations | `supabase/migrations/20260101000000_research_commons.sql` (105 lines)<br>`supabase/migrations/20260101000001_workspace_collaboration.sql` (56 lines)<br>`supabase/migrations/20260101000002_collaboration_polish.sql` (38 lines) | Research Commons RLS + tables, collaboration invites + AI usage + compare-and-write RPC, activity append RPC + member index |
| QA seed script | `supabase/qa/seed_workspace.sql` (81 lines) | Manual non-production QA fixture seeder |
| Client backend bridge | `src/app/utils/api.ts` (152 lines)<br>`src/app/lib/supabase.ts` (8 lines)<br>`utils/supabase/info.tsx` (4 lines)<br>`src/app/context/useWorkspaceRecord.ts` (74 lines)<br>`src/app/context/ProjectsContext.tsx` (83 lines)<br>`src/app/features/commons/repository.ts` (72 lines)<br>`src/app/features/commons/model.ts` (46 lines) | Browser Supabase client, Edge Function fetch wrapper, optimistic/CAS record store, Research Commons PostgREST repository |
| Backend test suites | `tests/workspace-edge.deno.ts` (114 lines)<br>`tests/workspace-collaboration-db.test.mjs` (49 lines)<br>`tests/research-commons-db.test.mjs` (70 lines)<br>`tests/collaboration-polish.test.mjs` | Edge route tests (Deno), Postgres RLS/RPC tests (PGlite), helper unit tests |

---

## 2. Verified Safeguards Already Working Well

1. **Per-request server-side JWT verification**: `supabase/functions/server/index.tsx:27-36` validates the `Bearer` token via `storage().auth.getUser(token)` on every route under `/make-server-a01f8da9/*` (except `/health`) and binds `userId`, verified `email` (gated on `user.email_confirmed_at`), and `name` from Supabase Auth.
2. **Strict KV key allowlist & owner scoping**: `index.tsx:38-43` validates key shape with a regex (`projects:user-created`, `library:(items|categories)`, `(tasks|resources|inbox|paper|comments):[0-9]+`) and strips/re-prefixes the authenticated owner ID so callers cannot read or write arbitrary KV keys.
3. **Collaborator scope isolation**: `index.tsx:231, 249` restricts accepted teammates to `paper`, `tasks`, and `comments` only (returning `403` for `resources` and `inbox`), and `index.tsx:267-271` prevents collaborators from attaching or modifying private file IDs in `paper:*`.
4. **Private file isolation & storage-path scrubbing**: `index.tsx:208-222` strips legacy `storagePath` and clears internal `url` fields; `index.tsx:327-355` validates UUID format, checks project membership and file attachment (`referencedFiles`) for collaborators, and streams bytes with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
5. **Optimistic concurrency & atomic DB RPCs**: `20260101000001_workspace_collaboration.sql:27-55` and `20260101000002_collaboration_polish.sql:7-37` use `pg_advisory_xact_lock`, `set search_path = ''`, and `revoke all ... from public, anon, authenticated` + `grant execute ... to service_role` for `workspace_compare_write`, `workspace_take_ai_slot`, and `workspace_append_activity`.
6. **Research Commons PostgreSQL RLS & column-level privacy**: `20260101000000_research_commons.sql:62-102` enables RLS on all three tables, revokes table-wide privileges, grants explicit non-`owner_id` columns to `authenticated`, hides `commons_visibility_events` completely from members, and provides a narrow `SECURITY DEFINER` RPC `commons_my_publication_ids()` with `set search_path = ''`.
7. **Server-enforced comment authorship**: `supabase/functions/server/paper-comments.ts:10-27` stamps `author`, `authorAccountId`, `createdAt`, and `timestamp` on the server for new threads/replies and preserves existing comment text so clients cannot forge another teammate's authorship or rewrite prior comments.
8. **AI secrets stay server-side**: `supabase/functions/server/assistant.ts:8-20` reads `RESEARCH_AI_PROVIDER_KEYS` from `Deno.env`, exposes only `{ id, label }` via `GET /ai/providers`, enforces input length caps (2,000 / 10,000 chars), and applies a 25-second `AbortSignal.timeout`.

---

## 3. Marked Findings — Needed Fixes (`[FIX]`)

### High Priority

#### `[FIX-01]` Deleting a project orphans all child KV records, `workspace_invites` rows, and Storage objects
- **Evidence**: `src/app/context/ProjectsContext.tsx:62` deletes a project purely by filtering `projects:user-created` and calling `PUT /kv/projects:user-created`. `supabase/functions/server/index.tsx` has no `DELETE` project route and `PUT /kv/:key` (`index.tsx:241-284`) performs no cleanup when a project ID disappears from `projects:user-created`.
- **Impact**:
  - `${owner}:paper:${id}`, `${owner}:tasks:${id}`, `${owner}:comments:${id}`, `${owner}:resources:${id}`, `${owner}:inbox:${id}`, and `${owner}:activity:${id}` stay in `kv_store_a01f8da9` indefinitely.
  - Rows in `public.workspace_invites` stay forever, consuming rows in `GET /shared-projects` (`index.tsx:108`, `.limit(100)`) and `GET /mentions` (`index.tsx:128`, `.limit(40)`) before being discarded when `ownedProject()` returns `null`.
  - Files in `research-private-uploads` remain orphaned with no garbage collection.

#### `[FIX-02]` `POST /activity/:projectId` accepts unvalidated arbitrary JSON and leaks raw error messages on `500`
- **Evidence**: `supabase/functions/server/index.tsx:358-402`.
  - Line `361`: `const entry = await c.req.json<Record<string, unknown>>();` does not catch malformed JSON (throws into `catch` and returns `500` with raw `e.message` instead of `400`).
  - Line `365-367`: `{ ...entry, ... }` spreads untrusted caller keys directly into the stored JSONB entry with no schema allowlist (`type`, `action`, `detail`, `author`, `initials`), no plain-object check, and no string length or size limit. For the project owner, `author` and `initials` are taken from the client payload rather than the authenticated token.
  - Lines `385-386` and `399-400`: `return c.json({ error: e.message }, 500);` exposes internal exception / database error strings directly to clients.
  - Line `378`: In the pre-migration fallback path, `const existing: unknown[] = (await kv.get(key)) ?? [];` does not verify `Array.isArray(existing)` before spreading `[newEntry, ...existing]`.

#### `[FIX-03]` Wildcard CORS (`origin: "*"`) is enabled on all authenticated Edge Function routes
- **Evidence**: `supabase/functions/server/index.tsx:12-18` sets `cors({ origin: "*", ... })` globally on `/*`.
- **Impact**: Any third-party web origin can issue cross-origin requests to the Edge Function API and read responses whenever an auth header is supplied. Restricting `origin` to an explicit configured allowlist (with local dev/preview origins configured via env var) hardens cross-origin boundaries.

#### `[FIX-04]` `POST /files` lacks magic-byte validation for DOCX/PPTX, lacks per-account storage quotas/rate limits, and runs `getBucket` on every upload
- **Evidence**: `supabase/functions/server/index.tsx:293-325`.
  - Lines `301-303`: Only `.pdf` checks file magic bytes (`%PDF-`). `.docx` and `.pptx` accept any arbitrary bytes up to 20 MB without checking the ZIP local-file signature (`PK\x03\x04`) or OOXML structure.
  - Lines `293-325`: No per-user daily upload rate limit or total storage quota exists; any signed-in account can upload unlimited 20 MB files.
  - Line `306`: `await sb.storage.getBucket(uploadsBucket)` executes an extra Storage Admin API call on every single upload instead of caching bucket verification per isolate or provisioning via migration/setup.

#### `[FIX-05]` `PUT /kv/:key` lacks payload size limits and schema validation for non-comment records, and skips CAS on non-collaborative keys
- **Evidence**: `supabase/functions/server/index.tsx:241-284` and `src/app/context/useWorkspaceRecord.ts:13, 43-46`.
  - Only `comments:*` runs structural validation (`mergeProjectComments`). `projects:user-created`, `library:*`, `tasks:*`, `resources:*`, `inbox:*`, and `paper:*` have no server-side byte-size limit or schema validation (for example, `paper:*` link versions do not reject non-`http:`/`https:` URLs like `javascript:` on write, relying purely on client-side `safeWebUrl` on read).
  - Line `255` & `280-282`: `projects:user-created`, `library:items`, `library:categories`, `resources:*`, and `inbox:*` bypass `workspace_compare_write` and perform blind `kv.set`, allowing two open tabs for the same account to silently overwrite each other.

---

### Medium Priority

#### `[FIX-06]` N+1 database & KV fan-out and silent truncation in `GET /shared-projects` and `GET /mentions`
- **Evidence**:
  - `supabase/functions/server/index.tsx:107-123` (`GET /shared-projects`): fetches up to 100 invites, then runs `Promise.all` doing `ownedProject()` (`kv.get`) + another `workspace_invites` query **per shared project** (up to 201 sequential/parallel queries per call).
  - `supabase/functions/server/index.tsx:125-153` (`GET /mentions`): fetches `mine = await kv.get("${user}:projects:user-created")` on line `130`, then inside `Promise.all` calls `ownedProject(candidate.owner, candidate.id)` on line `136` — **re-reading `${user}:projects:user-created` once for every owned project** (up to 40 redundant KV reads!) plus reading every `comments:${id}` key one by one (up to 80 more reads).
  - Hard `.limit(100)` / `.limit(40)` / `.slice(0, 40)` caps silently omit projects or mentions beyond those counts with no pagination or truncation indicator.

#### `[FIX-07]` `workspace_invites` constraints cause expired-invite lockouts, stale collaborator names, and cross-owner `project_id` collisions
- **Evidence**:
  - `supabase/migrations/20260101000001_workspace_collaboration.sql:9`: `unique (owner_id, project_id, email)` includes expired unaccepted invites. Attempting to re-invite the same email after 7 days fails with `23505` (`index.tsx:178`) until the owner manually deletes the expired row.
  - `supabase/migrations/20260101000001_workspace_collaboration.sql:10` + `index.tsx:59`: `unique (member_id, project_id)` assumes `project_id` is globally unique across all owners, even though `project_id` is client-generated via `Date.now()` (`ProjectsContext.tsx:15`) or fixed QA integers (`910000001`–`910000003` in `supabase/qa/seed_workspace.sql:29-31`). Two owners sharing a `project_id` cannot both invite the same collaborator, and `GET /project/:id` cannot disambiguate owner.
  - `index.tsx:202`: `member_name` is captured once on invite acceptance and never updated when the collaborator edits their display name via `supabase.auth.updateUser` (`ProfileModal.tsx:31`), leaving stale names in `GET /shared-projects` and `GET /team/:projectId`.

#### `[FIX-08]` `POST /ai/:projectId` deducts daily quota before upstream provider success and swallows DB error diagnostics
- **Evidence**:
  - `supabase/functions/server/assistant.ts:28-60`: `await takeSlot()` runs before calling OpenAI/Anthropic/Gemini. Provider `502` errors, timeouts (25s), or misconfigured API keys still consume the user's 30/day allowance.
  - `supabase/functions/server/index.tsx:99-103`: `.catch(() => ({ status: 503, ... }))` suppresses the underlying `workspace_take_ai_slot` error without logging it to Edge logs.
  - `supabase/migrations/20260101000001_workspace_collaboration.sql:17-22`: `workspace_ai_usage` retains rows forever with no pruning mechanism.

#### `[FIX-09]` `paper-comments.ts` single-word initials inconsistency and Unicode slice hazard
- **Evidence**: `supabase/functions/server/paper-comments.ts:9`:
  `const initials = author.name.split(/\s+/).slice(0, 2).map(word => word[0] ?? '').join('').toUpperCase();`
  - Does not call `initialsFromName` from `collaboration-helpers.ts`, so single-word names like `"Elena"` yield `"E"` instead of `"EL"`, leading spaces produce empty strings if invoked directly, and `word[0]` splits surrogate-pair characters.

#### `[FIX-10]` Redundant `createClient()` instantiation on every KV and DB call
- **Evidence**: `supabase/functions/server/kv_store.tsx:15-18` and `supabase/functions/server/index.tsx:20-22` instantiate a brand-new `SupabaseClient` inside every helper call (`kv.get`, `kv.set`, `storage()`) without `{ auth: { persistSession: false, autoRefreshToken: false } }`. Under concurrent `Promise.all` calls (`/mentions`, `/shared-projects`), this multiplies client allocation overhead inside the Edge isolate.

#### `[FIX-11]` `GET /files/:id` always performs two Storage calls, and client `downloadPrivateFile` omits `projectId`
- **Evidence**:
  - `supabase/functions/server/index.tsx:340-345`: `GET /files/:id` calls `bucket.list(owner, { search: fileId, limit: 4 })` before `bucket.download(...)` on every read.
  - `src/app/utils/api.ts:76-77`: `downloadPrivateFile(fileId, filename)` calls `getFile(fileId)` without forwarding `projectId`. Currently safe only because `ResourcesTab` is owner-only, but any shared-project caller invoking `downloadPrivateFile` will receive `404` from `index.tsx:332-342`.

#### `[FIX-12]` Activity entry ID collisions and ambiguous server-timezone timestamps
- **Evidence**: `supabase/functions/server/index.tsx:368-373`:
  - `id: Date.now()` can collide when two activity entries are recorded within the same millisecond (causing duplicate React keys in `ActivityTab.tsx` and `ProjectWorkspace.tsx:201`).
  - `timestamp: new Date().toLocaleString("en-US", ...)` formats server UTC time without a `"UTC"` suffix or an ISO 8601 `createdAt` field, unlike `paper-comments.ts:12` which stores both ISO `createdAt` and `"UTC"`.

#### `[FIX-13]` Research Commons SQL schema lacks `updated_at`, owner deletion, publish throttling, and paginated `ownWorks`
- **Evidence**: `supabase/migrations/20260101000000_research_commons.sql` and `src/app/features/commons/repository.ts:24-36`:
  - No `updated_at` column/trigger on `commons_publications` (edits overwrite silently).
  - No `DELETE` grant or RLS policy for publication owners (only `is_published = false` unpublishing is possible).
  - No per-user insert rate limit or row cap on `commons_publications` (PostgREST allows direct authenticated inserts).
  - `commons_my_publication_ids()` (`lines 95-100`) returns an unbounded set of UUIDs which `ownWorks()` (`repository.ts:33`) passes into `.in('id', ids)` in a single GET query string — risking URL length overflow for prolific authors.

#### `[FIX-14]` Gateway `verify_jwt = true` blocks `/health` and `config.toml` `project_id` differs from live ref
- **Evidence**: `supabase/config.toml:1-5` sets `project_id = "research-workspace"` (local CLI label; live project ref in `src/app/lib/supabase.ts:3` is `btwakgxtgvaxcfuxefrf`) and `verify_jwt = true`. Because `verify_jwt = true` runs at the Supabase gateway before Hono, `GET /make-server-a01f8da9/health` (`index.tsx:25`, intentionally registered before Hono's auth middleware) returns `401` to unauthenticated uptime probes (already noted in `README.md:9` and `research_workspace_qa_report.md:103`).

---

## 4. Marked Backlog — Needed New Backend Features / Infrastructure (`[MAKE]`)

| ID | Priority | Item to Make | Why It Is Needed |
| --- | --- | --- | --- |
| `[MAKE-01]` | **High** | **Atomic project deletion endpoint (`DELETE /projects/:projectId`)** | Cascade-delete `paper`, `tasks`, `comments`, `resources`, `inbox`, `activity` KV keys, associated `workspace_invites` rows, and project-exclusive Storage objects in `research-private-uploads`. |
| `[MAKE-02]` | **High** | **Orphaned Storage file garbage collection** | Reclaim abandoned files in `research-private-uploads` when `POST /files` succeeds but subsequent `PUT /kv/*` fails, or when versions/resources/library items are removed. |
| `[MAKE-03]` | **High** | **Server-side payload validation & size-cap middleware** | Enforce max JSON payload sizes and strict schemas on `PUT /kv/:key` (including `http:`/`https:` URL checks on link versions) and `POST /activity/:projectId`, plus ZIP magic-byte verification (`PK\x03\x04`) on DOCX/PPTX uploads in `POST /files`. |
| `[MAKE-04]` | **High** | **Per-account upload & invite rate limits / storage quotas** | Prevent storage abuse on `POST /files` and spam on `POST /team/:projectId` (mirroring the `workspace_ai_usage` atomic Postgres RPC pattern). |
| `[MAKE-05]` | **Medium** | **Batched reads (`kv.mget`) or Postgres normalization for projects/mentions** | Eliminate the N+1 read explosion on `GET /shared-projects` and `GET /mentions` and support true cursor pagination beyond 40/100 records. |
| `[MAKE-06]` | **Medium** | **Collaborator display-name sync (`workspace_profiles` or profile update hook)** | Keep teammate names fresh across `GET /shared-projects`, `GET /team/:projectId`, and `GET /mentions` whenever a user updates `full_name` in `ProfileModal`. |
| `[MAKE-07]` | **Medium** | **Globally unique project IDs (UUID or Postgres sequence)** | Eliminate cross-owner `project_id` collision risk in `workspace_invites` (`unique (member_id, project_id)`). |
| `[MAKE-08]` | **Medium** | **Allowlisted CORS configuration (`RESEARCH_ALLOWED_ORIGINS`)** | Replace wildcard `*` with explicit allowed frontend origins across production, preview, and local dev. |
| `[MAKE-09]` | **Medium** | **AI usage retention cleanup & upstream-failure refund/guard** | Avoid burning a user's 30/day AI quota on upstream `502`/timeout failures and periodically prune old `workspace_ai_usage` rows. |
| `[MAKE-10]` | **Medium** | **Research Commons lifecycle enhancements** | Add `updated_at`, optional owner delete policy, per-user publish quota, and paginated `commons_my_publications(page, limit)` RPC so `ownWorks()` never overflows GET query strings. |
| `[MAKE-11]` | **Low** | **Repeatable backend CI & deployment verification script** | Automate `deno test tests/workspace-edge.deno.ts`, PGlite migration tests (`20260101000000`–`20260101000002`), Edge Function deploy, and 2-account live isolation smoke checks. |

---

## 5. Verified vs. Unverified / Unknown Runtime State

To avoid any assumption about live infrastructure outside this container:

- **Verified locally (this repo)**:
  - All 3 SQL migration files (`20260101000000_research_commons.sql`, `20260101000001_workspace_collaboration.sql`, `20260101000002_collaboration_polish.sql`), all 5 Edge Function files under `supabase/functions/server/`, `supabase/config.toml`, `supabase/qa/seed_workspace.sql`, and all client API callers were inspected directly line by line.
  - Pure helper tests (`tests/collaboration-polish.test.mjs`, `tests/paper-collaboration.test.mjs`, `tests/project-activity.test.mjs`, `tests/research-commons.test.mjs`, `tests/research-import.test.mjs`, `tests/resource-upload.test.mjs`) execute and pass locally under `npx --yes tsx --test`.
- **Unknown / NOT verified against live Supabase (`btwakgxtgvaxcfuxefrf`)**:
  - Whether migrations `20260101000000`, `20260101000001`, and `20260101000002` have been applied to the live database (`research_workspace_qa_report.md:124` previously noted `20260101000000` was not yet applied; live status cannot be queried from this container without DB credentials).
  - Which exact revision of `make-server-a01f8da9` is currently deployed live (and whether `collaboration-helpers.ts`, `assistant.ts`, and `paper-comments.ts` are deployed).
  - Whether Supabase Edge Function secrets (`RESEARCH_AI_PROVIDER_KEYS`, `RESEARCH_GOOGLE_CLIENT_ID`, `RESEARCH_GOOGLE_PICKER_KEY`, `RESEARCH_GOOGLE_PROJECT_NUMBER`) are configured.
  - Whether `public.kv_store_a01f8da9` has RLS enabled or direct `anon`/`authenticated` grants revoked in the live database (note: `kv_store_a01f8da9` DDL is not in `supabase/migrations/`; only commented in `kv_store.tsx:4-7` — **verify in Supabase Dashboard that `anon` and `authenticated` have NO direct access to `kv_store_a01f8da9`!**).
  - Whether legacy public bucket `uploads` or legacy `anon` KV rows still exist on `btwakgxtgvaxcfuxefrf`.
  - PGlite DB tests (`tests/research-commons-db.test.mjs`, `tests/workspace-collaboration-db.test.mjs`, `tests/qa-seed-db.test.mjs`) and the Deno Edge test (`tests/workspace-edge.deno.ts`) were **skipped / not run** in this container because neither PGlite (`COMMONS_TEST_PGLITE`) nor the Deno CLI is installed here.
