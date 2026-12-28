# Change-Impact Index

Open the listed cards **before** editing. This is a routing table, not a copy of card waterfalls — if this file disagrees with a card, fix the card.

## Internal impact (walking outward)

| If you are changing… | Open first | Also check / Does not hit |
| --- | --- | --- |
| **KV key pattern or new workspace record type** | [workspace-record](../objects/workspace/workspace-record.md), [edge-server](../objects/backend/edge-server.md), [workspace-kv-sync](../processes/workspace-kv-sync.md) | Must update `workspaceKey()` regex in `supabase/functions/server/index.tsx:36` AND redeploy; does not hit `research-private-uploads` |
| **Paper versions, upload limits, or Storage bucket** | [private-file-version](../objects/papers/private-file-version.md), [paper-workspace](../objects/papers/paper-workspace.md), [paper-upload-and-preview](../processes/paper-upload-and-preview.md) | Check `cleanPaperRecord` (`index.tsx:43-57`) + `AddVersionModal` + `ImportResearchPage`; does not hit `PersonalLibrary` |
| **Auth, sign-out, or JWT checks** | [auth-session](../objects/workspace/auth-session.md), [supabase-client](../objects/backend/supabase-client.md), [auth-and-session](../processes/auth-and-session.md) | Two `signOut()` functions exist (`AuthContext.tsx:52` vs `api.ts:98` — `Sidebar` calls `api.ts`); changing `verify_jwt` changes whether unauthenticated `/health` passes the gateway |
| **Routes, sidebar nav, or project tabs** | [project](../objects/workspace/project.md), [project-tabs](../objects/workspace/project-tabs.md) | Check `src/app/routes.ts`, `RootLayout.tsx`, `Sidebar.tsx`, and `ProjectWorkspace.tsx` (`OverviewTab`); ignore leftover `TopNav.tsx` and `HomePage.v1.tsx` |
| **Existing research import** | [research-import](../objects/papers/research-import.md), [existing-research-import](../processes/existing-research-import.md) | Run `node --test tests/research-import.test.mjs`; does not hit `supabase/functions/server/index.tsx` |
| **Reference checker** | [reference-checker](../objects/papers/reference-checker.md) | Pure browser fetch to public APIs; does not hit `make-server-a01f8da9` or `kv_store_a01f8da9` |
| **Edge Function code or deploy config** | [edge-server](../objects/backend/edge-server.md), [edge-function-deploy](../processes/edge-function-deploy.md) | Local edits are not live until deployed as `make-server-a01f8da9` with `index.tsx` entrypoint |
| **Appearance / dark mode** | [auth-session](../objects/workspace/auth-session.md), [workspace-record](../objects/workspace/workspace-record.md) | Live key is `research-workspace:appearance` (`src/app/utils/appearance.ts:1`); `AppStore.ts:34-59` keeps a separate legacy `darkMode` key |
| **Cleanup / deleting unused files** | [leftover-ui-and-prototypes](../objects/legacy/leftover-ui-and-prototypes.md), [ghost-specs-and-unimplemented](../objects/legacy/ghost-specs-and-unimplemented.md) | Check `pnpm exec tsc --noEmit` and `tests/research-import.test.mjs` before removing any file |

## External consumers (walking backwards)

Nothing inside the repo lists every external pointer in. Confirmed external consumers at commit `c17bb68`:

| External system | What points into / couples to this repo | Breaks silently if… |
| --- | --- | --- |
| **Figma Make** (project `Design Radial Action Button (Copy)`) | Reads `vite.figma.config.ts`, `.figma/make/*`, `index.html`, `src/main.tsx`, `.mise.toml`, `guidelines/Guidelines.md`; serves dev on `$PORT` (default `8443`) | You remove React/Tailwind Vite plugins, delete `.figma/make/`, or change `vite.figma.config.ts` build scripts |
| **Supabase project `btwakgxtgvaxcfuxefrf`** | Hosts Edge Function `make-server-a01f8da9` (version `3`, `verify_jwt: true`), table `kv_store_a01f8da9`, private bucket `research-private-uploads`, and Supabase Auth | You rename `/make-server-a01f8da9/*` route prefixes, rename `kv_store_a01f8da9`, change `uploadsBucket`, or forget to redeploy after editing `supabase/functions/server/` |
| **Supabase Auth redirect URLs** | Password reset in `LoginPage.tsx:31` redirects to `${window.location.origin}/login` | Deployed origin is missing from Supabase Dashboard Auth redirect URL configuration |
| **GitHub (`OXYGEN143NOTAVAILABLE/RESEARCHWORKSPACE`)** | Canonical source repo cloned by agents/developers; `.gitattributes` tracks LFS assets | Large binary files bypass LFS rules |

Ask the owner before changing any external contract above.
