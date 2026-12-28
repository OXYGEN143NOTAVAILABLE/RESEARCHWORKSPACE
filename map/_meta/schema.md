# System Map Schema

Closed schema for `map/` — the edit graph for **Research Workspace**. Source files under `src/`, `supabase/`, `tests/`, and `guidelines/` remain the source of truth; cards cite them and never replace them.

## Node types

| `type` | Lives under | Template | Purpose |
| --- | --- | --- | --- |
| `object` | `map/objects/<cluster>/` | `map/_templates/object.md` | A durable noun: record type, subsystem, storage boundary, leftover bundle, or ghost spec |
| `process` | `map/processes/` | `map/_templates/process.md` | A verb: a repeating runtime or operational movement |

Do not invent additional node types without updating this schema.

## Clusters (`map/objects/`)

| Cluster | Scope |
| --- | --- |
| `workspace` | Auth session, KV record hook/store, projects, project tabs, personal library |
| `papers` | Paper workspace, version history, private file versions, research import, reference checker |
| `backend` | Hono Edge Function (`make-server-a01f8da9`), KV table wrapper, frontend Supabase client |
| `legacy` | Verified `leftover` (unreferenced files) and `ghost` (spec/unimplemented) inventories |

## Frontmatter

### Object cards (`type: object`)

```yaml
---
type: object
cluster: workspace | papers | backend | legacy
universe: live | leftover | ghost
status: stub | verified | stale
verified_at: YYYY-MM-DD
verified_commit: <short-sha>
description: One-line summary used by _tools/index.py
entity: <primary repo path>
---
```

### Process cards (`type: process`)

```yaml
---
type: process
status: stub | verified | stale
verified_at: YYYY-MM-DD
verified_commit: <short-sha>
description: One-line summary used by _tools/index.py
consumes:
  - ../objects/<cluster>/<card>.md
produces:
  - ../objects/<cluster>/<card>.md
---
```

`consumes:` and `produces:` entries must be relative `.md` paths so `_tools/links.py` validates them.

## Universes

| Value | Meaning |
| --- | --- |
| `live` | Reachable from `src/main.tsx` or deployed as active backend/test code. Implement and cite against these. |
| `leftover` | Present in the repo but unreachable from `src/main.tsx`. Do not edit or wire unless explicitly asked. |
| `ghost` | Described in specs, imports, or disclaimers, but not implemented. Do not implement against these as live behavior. |

## Status lifecycle

- `stub`: placeholder card created before verification.
- `verified`: checked directly against source on `verified_at` at `verified_commit`, with `path:line` citations.
- `stale`: source changed after `verified_commit`; re-verify before relying on its `Hits` / `Does not hit`.

## Naming and link rules

- Filenames: `kebab-case.md`.
- Every card keeps the required sections from its template in `_templates/`.
- Line citations go in backticks (for example `` `src/app/utils/api.ts:7` ``), not inside markdown link URLs, because `_tools/links.py` strips `#anchors` only and not `:line`.
- Generated `_index.md` files are rebuilt with `python -I map/_tools/index.py` and never hand-edited.
