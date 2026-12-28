---
type: object
cluster: workspace
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: ResearchProject record, ProjectsContext hook, and workspace shell routes
entity: src/app/context/ProjectsContext.tsx
---

# Project

The top-level `ResearchProject` record stored under `projects:user-created` and managed through `useProjects()` across the dashboard, project library, and project workspace.

## Why this shape

`ProjectsProvider` is now a no-op wrapper (`src/app/context/ProjectsContext.tsx:52-54`) kept so legacy imports compile while `useProjects()` delegates directly to the shared `useWorkspaceRecord('projects:user-created', [])` cache. `progress` is `number | null` so imported drafts never fabricate a completion percentage (`src/app/data/projects.ts:13`, `src/app/utils/researchImport.ts:53`).

## Shape

- `ResearchProject` fields: `id`, `title`, `description`, `field`, `status` (`Active | Completed | On Hold | Planning`), `progress`, optional `imported` metadata (`token`, `importedAt`, `completedOn`, `nextStep`), `members`, `leader`, `lastUpdated`, `createdDate`, `currentMilestone`, `taskStats` (`src/app/data/projects.ts:7-21`).
- Mutations in `useProjects()` (`src/app/context/ProjectsContext.tsx:25-49`): `addProject`, `saveImportedProject` (idempotent on `imported.token`), `updateProject`, `deleteProject`.
- Protected routes serving projects (`src/app/routes.ts:26-30`): `/`, `/projects`, `/projects/import`, `/project/:id`, `/project/:id/paper/:sectionId`.
- `ProjectWorkspace` tabs (`src/app/components/ProjectWorkspace.tsx:21-28`): `overview`, `paper`, `tasks`, `resources`, `activity`, `inbox`.

Citations: `src/app/context/ProjectsContext.tsx:7-54`, `src/app/data/projects.ts:7-21`, `src/app/routes.ts:26-30`, `src/app/components/ProjectWorkspace.tsx:21-28`

## Connected to

- **owns:** project metadata and `imported` provenance token
- **owned-by:** [Workspace Record](workspace-record.md) (`projects:user-created`)
- **joins:** [Project Tabs](project-tabs.md), [Paper Workspace](../papers/paper-workspace.md), [Research Import](../papers/research-import.md)
- **looks-like-but-is-not:** `src/app/data/projects.ts` `projects` export (commented-out sample array; zero seed data is shipped)

## If you change this

- **Hits:** `HomePage`, `ProjectLibrary`, `ProjectWorkspace`, `CreateProjectModal`, `ImportResearchPage`, and `tests/research-import.test.mjs` if `ResearchProject` fields change
- **Does not hit:** `supabase/functions/server/index.tsx` route signatures (unless the `projects:user-created` key name changes)

## Surfaces

| Surface | Role |
| --- | --- |
| `HomePage`, `ProjectLibrary` | list, filter, and create projects |
| `ProjectWorkspace` | displays project shell and routes between the six tabs |
| `ImportResearchPage` | calls `saveImportedProject` after saving the baseline paper |

## See

- Source: [src/app/context/ProjectsContext.tsx](../../../src/app/context/ProjectsContext.tsx)
- Source: [src/app/data/projects.ts](../../../src/app/data/projects.ts)
- Source: [src/app/components/ProjectWorkspace.tsx](../../../src/app/components/ProjectWorkspace.tsx)
