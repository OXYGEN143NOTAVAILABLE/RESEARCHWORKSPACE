# How to Walk the Research Workspace Map

This folder is an ICM **System map**. It answers *what exists*, *what moves*, and *what else moves when you edit X* without loading the entire repository.

## Reading order (keep under ~8,000 tokens per task)

1. **L0:** [AGENTS.md](AGENTS.md) — routing and top name collisions.
2. **L1:** [objects/CONTEXT.md](objects/CONTEXT.md), [processes/_index.md](processes/_index.md), or [effects/CONTEXT.md](effects/CONTEXT.md).
3. **L2:** Open only the 1–3 cards relevant to the change.
4. **Source:** Follow a card's `See` link straight into `src/`, `supabase/`, `tests/`, or `guidelines/`.

Do not read all of `objects/` at once.

## The three universes

| Universe | Meaning | Rule |
| --- | --- | --- |
| `live` | Reachable from `src/main.tsx` or active Edge Function / tests | Safe to cite and change as current behavior |
| `leftover` | Still on disk, unreachable from `src/main.tsx` | Do not wire into new code or assume edits change the running app |
| `ghost` | Specs, mockups, or disclaimed features not built in code | Do not implement against these as live behavior |

## Name collisions

| Product / repo term | Code / deployed name | Universe | Notes |
| --- | --- | --- | --- |
| Research Workspace | `Design Radial Action Button (Copy)` | `live` | Figma Make & Supabase project display name (`btwakgxtgvaxcfuxefrf`) |
| `RadialActionButton.tsx` | `src/app/components/RadialActionButton.tsx` | `leftover` | Legacy starter component; unreferenced from `src/main.tsx` |
| Edge Function API | `supabase/functions/server/index.tsx` → `make-server-a01f8da9` | `live` | Staged under `make-server-a01f8da9/` when deploying |
| Vite SPA entry | `index.html` → `src/main.tsx` | `live` | Distinct from leftover `src/app/index.html` |
| Appearance setting | `research-workspace:appearance` | `live` | Preserved across sign-out in `src/app/utils/api.ts`; distinct from legacy `darkMode` key in `AppStore.ts` |
| Paper upload bucket | `research-private-uploads` | `live` | Private Storage bucket; legacy public `uploads` bucket is not used by `server/index.tsx` |
| Legacy `anon` KV records | `${owner}:...` vs `anon:...` | `ghost` | Old shared `anon` KV rows are never imported into authenticated accounts |

## Baseline verification

- Cards marked `status: verified` were audited against commit `c17bb68` on `2026-12-28`.
- Before changing a file, check [effects/CONTEXT.md](effects/CONTEXT.md) for both internal hits and external consumers.
