# Research Workspace — Frontend & Backend QA Report

> [!NOTE]
> Standalone report for **`OXYGEN143NOTAVAILABLE/RESEARCHWORKSPACE`** on branch `feature/research-commons`.

## Snapshot

| Item | Value |
| --- | --- |
| **Branch / baseline** | `feature/research-commons` @ `0bc429c` (built on `71f423a` — `Add isolated sample research workspace`) |
| **Commits included** | `689fade` (ICM system map & root routing) · `0bc429c` (automatic derived progress & project header cleanup) |
| **Dev server** | Vite v6.3.5 at `http://localhost:8443/` (`vite.figma.config.ts`) |
| **Supabase project** | `btwakgxtgvaxcfuxefrf` (`Design Radial Action Button (Copy)`, `us-east-1`, `ACTIVE_HEALTHY`) |
| **Edge Function** | `make-server-a01f8da9` — **v3 `ACTIVE`**, `verify_jwt: true`, entrypoint `supabase/functions/make-server-a01f8da9/index.tsx` |
| **Automated checks** | Unit tests: **13/13 passed** (`project-progress`, `research-import`, `research-commons`, `resource-upload`) · TypeScript: **`tsc --noEmit` exit 0** · ICM links: **29 files, 164 links, 0 broken** (`map/`); **37 files, 178 links, 0 broken** (root, `--skip src --skip .figma`) |
| **Pre-existing user data** | Project `dwa` remained intact after all live QA tests and cleanup *(check `/library` for leftover `QA Live Lib Link`)* |

---

# Part 1 — Frontend Report

## 1.1 Implemented & Live-Verified Fixes (`0bc429c`)

| Fix | Files | Verified Result |
| --- | --- | --- |
| **Removed redundant header `Resources` button & slide-over drawer** | [ProjectWorkspace.tsx](src/app/components/ProjectWorkspace.tsx) | Header toggle count = `0`; `Resources` tab inside `nav[aria-label="Project sections"]` is now the single home |
| **Replaced manual progress slider with automatic derived progress** | [projectProgress.ts](src/app/utils/projectProgress.ts), [project-progress.test.mjs](tests/project-progress.test.mjs), [AppStore.ts](src/app/context/AppStore.ts#L25), [ProjectLibrary.tsx](src/app/components/ProjectLibrary.tsx#L47-L53), [HomePage.tsx](src/app/components/HomePage.tsx#L404-L407) | Combined 50/50 standard sections + completed tasks (`100%` when `Completed`; imported whole-manuscript baselines stay `"Imported baseline"` until chapters or tasks exist). Live-verified: `0%` → upload 1 section (`11%`) → add 2 tasks (`6%`) → complete 1 task (`31%`), synced across `/projects` (after reload) and `/`; imported draft showed `"Imported baseline"` → complete 1 task (`100%`). Read-only `role="progressbar"` visible on both `1440×900` (Light & Dark) and `390×844` mobile |
| **Header polish (`Back`, `Project Switcher`, `Delete`)** | [ProjectWorkspace.tsx](src/app/components/ProjectWorkspace.tsx) | `Back to Projects` has `aria-label` + `min-h-11`; `Project Switcher` uses semantic dark tokens and closes on `Escape` (verified in Light & Dark); `Delete project` has `aria-label` and `44×44px` target |

## 1.2 UI QA Coverage Matrix

| Area | Route / Feature | Demo (`1440` / `390`) | Live Signed-in (`1440` / `390`) | Notes |
| --- | --- | --- | --- | --- |
| Auth guards | `/` → `/login`, `/commons` → `/login` | PASS | — | Redirects cleanly when signed out |
| Sign-in / Register / Reset | `/login` | WARN | — | All modes work; password toggle `aria-label` stays `"Show password"` when revealed |
| Chrome & Appearance | Sidebar, `aria-current`, hide/show, Light/Dark/System, 3 palettes | PASS | PASS | Clean semantic theming across main shell |
| Overview Dashboard | `/` | WARN | PASS | Live timestamps real (`Just now`); demo shows `1/1/1970` epoch timestamps |
| Projects & Create modal | `/projects` | PASS | PASS | Search, empty-search + clear, Escape/Cancel, creation, reload persistence |
| Import Existing Research | `/projects/import` | WARN | PASS / WARN | PDF & Link baselines work, `Imported baseline` shown; React controlled/uncontrolled warning on toggle in demo pass; brief `0/9` flash before hydration |
| Header: Project Switcher | Dropdown | — | PASS | `aria-expanded`, Light/Dark surfaces, `Escape` closes |
| Header: Delete Project | `Delete? Yes / No` | — | PASS | `No` cancels; `Yes` permanently removes across reload |
| Header: Progress Bar | Read-only `role="progressbar"` | — | PASS | Auto-derived & synced (`0% → 11% → 6% → 31%`, imported `Imported baseline → 100%`), visible on desktop & mobile |
| Tab: `Overview` | `/project/:id` | PASS | PASS | Stats, Continue link, activity preview accurate |
| Tab: `Your Paper` | `?tab=paper` | PASS | PASS | Upload v1/v2, history expand, restore v1, reload persistence |
| Tab: `Tasks` | `?tab=tasks` | WARN | PASS | Add, transition, filter, reload persistence; due date input unlabeled |
| Tab: `Resources` | `?tab=resources` | PASS | PASS | Filters, search + clear, download, add link, upload PDF, inline Check references → save, reload persistence |
| Tab: `Activity` | `?tab=activity` | PASS | **FAIL** | Overview `Recent Activity` persists, **but Activity tab showed `All 0 / No activity yet` after reload** (and missed new Inbox entries) |
| Tab: `Inbox` | `?tab=inbox` | WARN | PASS | Add note, bookmark, `#qa` filter, reload persistence; uses `prompt()`, `forwardRef` warning, unlabeled `...` button |
| Paper Reader | `/project/:id/paper/:sectionId` | **FAIL** (demo) | PASS (live) | Live `blob:` preview, download, pane toggles, comment + reply persisted, 0 overflow on `1440`/`390`. *(Demo pass saw `1564px` iframe overflow/overlap on `1440px` — check `<main>` `overflow-x-hidden`)* |
| Profile Modal | Sidebar `Profile` (live-only) | N/A | **FAIL** | Missing `role="dialog"` / `aria-modal`, `Escape` does not close, unlabeled Edit/Save icon buttons |
| Personal Library | `/library` | **FAIL** | PASS | Save link/PDF + reload work; **dropdown menus clipped by `overflow-hidden`**, no Link-to-project action, unlabeled buttons |
| Reference Checker | `/reference-checker` | WARN | PASS | Live Crossref DOI + Google Public DNS work; dedupes entries; `"1 duplicates skipped"` grammar |
| Research Commons | `/commons`, `/commons/publish` | N/A | WARN (DB) | Shows migration-missing fallback banner cleanly; publish form renders all fields |
| Mobile Layout | `390×844` across all routes/tabs | PASS | PASS | `0` horizontal overflow on live & demo routes checked; drawer & single-pane reader toggles work |

## 1.3 Open Frontend Defects

### High
1. **`ActivityTab` shows `All 0 / No activity yet` after reload** — [ActivityTab.tsx](src/app/components/ActivityTab.tsx#L73-L79). Has no loading/error state; silently displays empty when `getActivity()` fails or lags (unlike `OverviewTab`).
2. **`ProfileModal` accessibility & `Escape` handling** — [ProfileModal.tsx](src/app/components/ProfileModal.tsx#L46-L108). Missing `role="dialog"`, `aria-modal="true"`, modal-level `Escape` handler, and accessible names on the Edit/Save icon buttons (`:79`, `:87`).
3. **`PersonalLibrary` dropdown clipping** — [PersonalLibrary.tsx](src/app/components/PersonalLibrary.tsx#L132), [L220](src/app/components/PersonalLibrary.tsx#L220), [L778](src/app/components/PersonalLibrary.tsx#L778). `overflow-hidden` clips both the Quick-Save upward `Category` picker (`bottom-full`) and the item `...` menu.

### Medium
4. **Personal Library missing "Link to project" action** — [PersonalLibrary.tsx](src/app/components/PersonalLibrary.tsx#L286) reads `item.linkedProjectIds`, but exposes no UI to attach an item to a project.
5. **Demo `Recent Project Activity` displays `1/1/1970`** — [HomePage.tsx](src/app/components/HomePage.tsx#L464) formats `new Date(entry.id).toLocaleString()`, while `src/app/features/demo/store.ts:120` (removed in `19b9b3c`) uses `id: id + 1` (`1000102` ms after Unix epoch).
6. **React console warnings** — [InboxTab.tsx](src/app/components/InboxTab.tsx#L219) plain function inside `<AnimatePresence mode="popLayout">` (`:547`) triggers `forwardRef` warning (and `:417` uses native `window.prompt()`); `ImportResearchPage.tsx` triggers controlled/uncontrolled warning when toggling `Completed` / `Use a link`.
7. **Unlabeled controls across routes** — [LoginPage.tsx](src/app/components/LoginPage.tsx#L266) (static `"Show password"` label), `TasksTab` Due date input, `InboxTab` `...` menu button, `PersonalLibrary` color swatches / `...` menu / search clear `X` button.
8. **Paper Reader `<main>` horizontal overflow guard** — [PaperWorkspace.tsx](src/app/components/PaperWorkspace.tsx#L484), [L637](src/app/components/PaperWorkspace.tsx#L637). Demo run reproduced `1564px` overflow overlapping Comments; live run measured `1440px`. Add `overflow-x-hidden` on `<main>` to prevent recurrence.

### Low / Cosmetic
9. **`ReferenceChecker` singular grammar** — [ReferenceChecker.tsx](src/app/components/ReferenceChecker.tsx#L106): `${duplicates} duplicates skipped` → singularize when `duplicates === 1`.
10. **Imported baseline repeated label** — header displays `"Imported baseline"` both inside the badge and as the subtext underneath when no tasks/chapters exist.
11. **Hydration flash** — Overview / imported project briefly flashes `0/9 Sections filled` before KV sections finish loading.
12. **Dark mode tiles & reader UX** — Personal Library category icon tiles retain bright light backgrounds in Dark mode; Paper Reader lacks an in-reader version switcher.
13. **22 unreferenced leftover files** under `src/app/` (cataloged in [leftover-ui-and-prototypes.md](map/objects/legacy/leftover-ui-and-prototypes.md), including `RadialActionButton.tsx`, `HomePage.v1.tsx`, `TopNav.tsx`, `lib/userState.ts`, `src/app/{index.html,script.js,styles.css}`).

## 1.4 `ui-design-learnings` Compliance & Skill Drift

| Section (`ui-design-learnings/SKILL.md`) | Status | Summary |
| --- | --- | --- |
| **1. Design around the work** | **PASS** *(improved)* | Redundant header `Resources` drawer removed; 6 consistent tabs; clear next steps |
| **2. Visual system & semantic tokens** | **PARTIAL** | Warm Paper Light/Dark palette clean; hardcoded `bg-white`/`bg-gray-*` remain in legacy tabs & `PersonalLibrary` tiles |
| **3. 7 UI states + Product honesty** | **PARTIAL** | Automatic progress & `"Imported baseline"` now honest; `ActivityTab` hides errors as `0`, Overview flashes `0/9`, `PersonalLibrary` lacks Link-to-project UI |
| **4. Accessibility (WCAG 2.1)** | **FAIL** | Header `Back`/`Delete`/`Switcher`/progress bar now fixed; `ProfileModal`, `TasksTab`, `InboxTab`, `PersonalLibrary`, `LoginPage` still have missing labels / dialog semantics |
| **5. Pre-ship checklist** | **PARTIAL** | 1-account reload persistence verified except `ActivityTab`; **2-account private-file isolation not yet run** |

**Skill drift (4 rules in [guidelines/UI-Design-Learnings.md](guidelines/UI-Design-Learnings.md) missing from the external `ui-design-learnings/SKILL.md`):**
1. *Meet researchers at their actual stage* (whole-manuscript import, separate original vs import dates, never infer progress from files).
2. *Three browser-local palettes* (Warm Paper, Neutral, High Contrast).
3. *Organize around the next action* (resume action before metrics; keep Reference Checker reachable if projects fail to load).
4. *Make filters visible and counts explainable* (status counts reflect other active filters; loading/failed reads never imply `0`).

---

# Part 2 — Backend Report

## 2.1 Deployed Edge Function (`make-server-a01f8da9`)

- **Source:** [supabase/functions/server/index.tsx](supabase/functions/server/index.tsx) + [kv_store.tsx](supabase/functions/server/kv_store.tsx)
- **Target:** `https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/make-server-a01f8da9` (v3, `ACTIVE`, `verify_jwt: true`)
- **Live probe results:**
  - `OPTIONS /kv/projects:user-created` → **`204 No Content`** from Deno edge runtime (`x-deno-execution-id` confirmed, allows `Content-Type,Authorization,apikey` and `GET,POST,PUT,DELETE,OPTIONS`).
  - `GET /health` (unauthenticated) → **`401 UNAUTHORIZED_NO_AUTH_HEADER`** from Supabase gateway (expected while `verify_jwt: true`).
  - `GET /kv/projects:user-created` (unauthenticated) → **`401 UNAUTHORIZED_NO_AUTH_HEADER`** from gateway.

### Route & Security Inventory

| Route | Auth / Isolation | Storage / Behavior | Live Status |
| --- | --- | --- | --- |
| `GET /health` | Gateway `verify_jwt: true` | Returns `{ status: "ok" }` | Blocked unauth (`401`) |
| `GET /kv/:key` | Bearer JWT → `auth.getUser(token)` + `workspaceKey()` allowlist | Reads `${owner}:${key}` from `kv_store_a01f8da9`; `Cache-Control: no-store`; runs `cleanPaperRecord` on `paper:` | Verified live (projects, paper, tasks, resources, inbox, library persist across reload) |
| `PUT /kv/:key` | Same allowlist & owner prefix | Upserts `${owner}:${key}`; strips `storagePath` and internal URLs on `paper:` | Verified live |
| `POST /files` | Bearer JWT | Validates PDF/DOCX/PPTX, ≤20 MB, `%PDF-` header; uploads to private bucket `research-private-uploads` at `${userId}/${uuid}.${ext}`; returns `{ id }` | Verified live (673 B PDF) |
| `GET /files/:id` | Bearer JWT + UUID regex + owner folder `list(owner, ...)` | Streams bytes with `private, no-store` and `X-Content-Type-Options: nosniff` | Verified live (private downloads & `blob:` preview) |
| `POST /activity/:projectId` | Bearer JWT | Prepends entry to `${userId}:activity:${projectId}` (capped at 200) | Partial — Overview shows entries; **Activity tab showed `0` after reload** |
| `GET /activity/:projectId` | Bearer JWT | Returns `{ entries }` | Investigate alongside silent catch in `api.ts` |

## 2.2 Database, Schema & Pending Migrations

| Object | Status | Security / Audit Notes |
| --- | --- | --- |
| `public.kv_store_a01f8da9` | **LIVE** | `(key TEXT PRIMARY KEY, value JSONB NOT NULL)`. Accessed exclusively via `service_role` in Edge Function; user isolation enforced by `${owner}:` prefix in `index.tsx` |
| Bucket `research-private-uploads` | **LIVE** | Created `public: false`, 20 MB limit; opaque UUID IDs only |
| **`supabase/migrations/20260101000000_research_commons.sql`** | **NOT APPLIED** | Causes `/commons` to display the missing-migration fallback banner |

### Security Audit of Pending Research Commons Migration
Reviewed [20260101000000_research_commons.sql](supabase/migrations/20260101000000_research_commons.sql):
- **Strong isolation:** RLS enabled on all 3 tables (`commons_publications`, `commons_bookmarks`, `commons_visibility_events`); `revoke all` from `public, anon, authenticated` followed by explicit **column-level grants** hiding `owner_id` from member `SELECT` queries.
- **Narrow RPC:** `commons_my_publication_ids()` (`SECURITY DEFINER`, `search_path = ''`) exposes only the caller's own publication IDs without leaking `owner_id`.
- **Audit trail:** `commons_visibility_events` is trigger-populated and completely unreadable by members.
- **Input constraints:** strict `CHECK` regex blocks non-HTTPS, whitespace, query/fragment tokens, localhost/internal/example domains, and `supabase.co` / `figma.site` links.
- **Note:** Requires running `COMMONS_TEST_PGLITE=... node --test tests/research-commons-db.test.mjs` and a 2-account live smoke test after applying.

## 2.3 Open Backend / Operational Defects & Risks

| Severity | Issue | Location / Detail |
| --- | --- | --- |
| **High** | **`api.ts` silently swallows Activity errors** | [api.ts](src/app/utils/api.ts#L102-L119): `logActivity()` swallows rejections with `.catch(() => {})`, and `getActivity()` returns `[]` on any error — hiding network/server errors and contributing to the `ActivityTab` `0` bug |
| **High** | **Research Commons migration not yet applied** | [20260101000000_research_commons.sql](supabase/migrations/20260101000000_research_commons.sql) must be applied on `btwakgxtgvaxcfuxefrf` before `/commons` works live |
| **Medium** | **No committed `supabase/config.toml`** | Repo stores Edge Function under `supabase/functions/server/` with `index.tsx`, so CLI deploys require manual staging under `make-server-a01f8da9/` with explicit `entrypoint = "./functions/make-server-a01f8da9/index.tsx"` |
| **Medium** | **Unauthenticated `/health` blocked by `verify_jwt: true`** | Monitoring pings without a JWT receive `401` from the gateway instead of `200 { status: "ok" }` (intentional if keeping gateway JWT checks strict) |
| **Medium** | **No abandoned-upload cleanup job** | If `POST /files` succeeds during Import / Add Version / Resource Upload and the subsequent KV `PUT` never completes, the private object remains orphaned in `research-private-uploads` |
| **Medium** | **Legacy storage & KV namespace hygiene** | Per `README.md`, legacy **public** `uploads` bucket items were not migrated/revoked, and legacy `anon` KV rows were not imported — review before real research data |
| **Medium** | **2-account authorization smoke test pending** | Cross-account isolation for `GET /files/:id`, `/kv/:key`, and Commons RLS needs verification with a second live account |
| **Low** | **Windows local dev friction** | `pnpm-workspace.yaml` restricts `supportedArchitectures.os` to `linux` (for Figma Make), requiring a temporary `win32` install override on Windows; `.mise.toml` pins `pnpm@10.34.3` |

---

## Recommended Next Steps

- **Frontend Track:**
  1. Fix `ActivityTab` loading/error/sync behavior + `api.ts` error propagation.
  2. Fix `ProfileModal` (`role="dialog"`, `Escape`, button `aria-label`s) and `PersonalLibrary` menu clipping (`overflow-hidden` → portal/unclipped container).
  3. Clean up remaining medium/low items (`InboxTab` `forwardRef` + replace `prompt()`, `LoginPage` toggle label, `TasksTab` due date label, `ReferenceChecker` singularization, `HomePage` demo `1970` timestamps, `PaperWorkspace` `overflow-x-hidden`, imported-baseline duplicate subtext).
  4. Sync the 4 missing rules into `ui-design-learnings/SKILL.md` and refresh `map/` ICM cards for `feature/research-commons`.
- **Backend Track:**
  1. Review and apply `supabase/migrations/20260101000000_research_commons.sql` to `btwakgxtgvaxcfuxefrf` and run the Commons DB/RLS test.
  2. Run a 2-account live isolation smoke test covering `/kv/:key`, `/files/:id`, and `/commons`.
  3. Add a committed `supabase/config.toml` (or deploy script) documenting `make-server-a01f8da9` + `index.tsx` entrypoint so deploys are repeatable.
  4. Decide whether to leave `verify_jwt: true` (blocking unauth `/health`) or keep gateway verification on and rely on Hono's `auth.getUser(token)` middleware.
