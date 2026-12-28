# Research Workspace — System Map

Walkable edit graph for **Research Workspace** (`src/` React/Vite SPA + `supabase/functions/server/` Edge Function). Source stays in place; this map cites it and never copies specs.

## Where things live

| Path | Holds |
| --- | --- |
| [CONTEXT.md](CONTEXT.md) | How to walk this map, universe rules, full name-collision table |
| [objects/CONTEXT.md](objects/CONTEXT.md) | Noun cards clustered into `workspace`, `papers`, `backend`, `legacy` |
| [processes/_index.md](processes/_index.md) | Verb cards for runtime and deployment flows |
| [effects/CONTEXT.md](effects/CONTEXT.md) | Change-impact index and external consumers (read before editing) |
| [_meta/schema.md](_meta/schema.md) | Closed node types, frontmatter, status lifecycle |
| `_templates/` | Blank starters (`object.md`, `process.md`) |
| `_tools/` | `index.py` (rebuild `_index.md`) and `links.py` (verify links) |

## Route by task

| If you need to… | Go to |
| --- | --- |
| Know what a noun/subsystem owns | [objects/CONTEXT.md](objects/CONTEXT.md) |
| Trace how a flow executes | [processes/_index.md](processes/_index.md) |
| Check what an edit hits (and does not hit) | [effects/CONTEXT.md](effects/CONTEXT.md) |
| Check if a file is live, leftover, or ghost | [objects/legacy/_index.md](objects/legacy/_index.md) |
| Rebuild indexes or validate links | Run `python -I map/_tools/index.py objects/workspace objects/papers objects/backend objects/legacy processes` then `python -I map/_tools/links.py` |

## Name collisions (read first)

- **`Design Radial Action Button (Copy)`** = Figma Make and Supabase project name (`btwakgxtgvaxcfuxefrf`) for **Research Workspace**. The file `src/app/components/RadialActionButton.tsx` itself is **leftover** (unused).
- **`supabase/functions/server/`** = source directory in this repo for the deployed Edge Function slug **`make-server-a01f8da9`** (public URL `/functions/v1/make-server-a01f8da9`). `server` is not an extra URL segment.
- **Root `index.html`** = live Vite entry. `src/app/index.html`, `src/app/script.js`, and `src/app/styles.css` are **leftover**.
- **`kv_store_a01f8da9`** = Postgres table backing account-scoped workspace records (`${userId}:...`), accessed only via `supabase/functions/server/kv_store.tsx`.
