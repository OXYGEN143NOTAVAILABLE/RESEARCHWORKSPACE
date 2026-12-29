# Research Workspace

React + Vite + Tailwind CSS SPA inside Figma Make (project name: `Design Radial Action Button (Copy)`), backed by Supabase Auth and the **`make-server-a01f8da9`** Edge Function on project `btwakgxtgvaxcfuxefrf`.

## Where to go

| Task | Go to |
| --- | --- |
| Design system contract, tokens & anti-slop rules | [DESIGN.md](DESIGN.md) |
| Product audience, workflows & invariants | [PRODUCT.md](PRODUCT.md) |
| Architecture, nouns, live vs. leftover/ghost files | [map/AGENTS.md](map/AGENTS.md) |
| Check what a change hits before editing | [map/effects/CONTEXT.md](map/effects/CONTEXT.md) |
| Run, build, deploy, and smoke-test instructions | [README.md](README.md) |
| Design rationale, UI states, and review checklist | [guidelines/UI-Design-Learnings.md](guidelines/UI-Design-Learnings.md) |
| Existing research import behavior & scope | [guidelines/Existing-Research-Import.md](guidelines/Existing-Research-Import.md) |
| Project guidelines (workflow & UI rules) | [guidelines/Guidelines.md](guidelines/Guidelines.md) |
| Edge Function source (deployed as `make-server-a01f8da9`) | [supabase/functions/server/index.tsx](supabase/functions/server/index.tsx) |

## Quick checks & dev server

- A Vite dev server runs in Make on `$PORT` (default `8443`) with hot reload.
- Design system audit: `node scripts/design-audit.mjs`.
- Unit tests: `node --test tests/*.test.mjs`.
- Pre-publish check: `pnpm exec tsc --noEmit && pnpm build`.
- Map maintenance: `python -I map/_tools/index.py objects/workspace objects/papers objects/backend objects/legacy processes` then `python -I map/_tools/links.py`.

## Key root files

- `index.html` / `src/main.tsx` — live browser entry point (do not confuse with leftover `src/app/index.html`)
- `vite.figma.config.ts` — Figma Make wrapper configuration
- `.mise.toml` — toolchain versions
