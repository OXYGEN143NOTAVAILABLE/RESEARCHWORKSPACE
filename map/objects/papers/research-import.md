---
type: object
cluster: papers
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Guided import flow turning an existing file or link into a project with an Imported baseline
entity: src/app/utils/researchImport.ts
---

# Research Import

Guided flow at `/projects/import` (`ImportResearchPage` + pure orchestrator `completeResearchImport`) that brings an existing proposal, draft, or completed manuscript into the workspace as a single baseline version.

## Why this shape

`completeResearchImport` is factored out of React so its retry and idempotency invariants are unit-tested directly with `node --test tests/research-import.test.mjs`. Keeping `progress: null` for non-completed imports prevents inventing completion percentages (`src/app/utils/researchImport.ts:53`). Checking the project list before uploading prevents orphaned private files when the backend is unreachable (`src/app/utils/researchImport.ts:25-26`).

## Shape

- Route: lazy `/projects/import` → `ImportResearchPage` (`src/app/routes.ts:28`).
- Baseline section ID: `BASELINE_SECTION = 'imported-research'` (`src/app/utils/researchImport.ts:4`), titled `'Original research'` with `importedBaseline: true` (`:30,45`).
- Stages (`importStages`, `src/app/utils/researchImport.ts:5-9`): `Planning` ("Proposal or notes"), `Active` ("In progress"), `Completed` ("Completed").
- Retry state (`attempt` ref in `src/app/components/ImportResearchPage.tsx:19,55-59`) lives only in memory on the open page: stores `{ id, token, importedAt, owner, version?, paperSaved? }`.
- Behavior spec: `guidelines/Existing-Research-Import.md` (states automatic chapter splitting, bulk folder import, and earlier version reconstruction are out of scope).
- Automated tests: `tests/research-import.test.mjs` (4 tests covering link baseline, file retry reuse, completed date separation, and offline project-list guard).

Citations: `src/app/utils/researchImport.ts:4-66`, `src/app/components/ImportResearchPage.tsx:14-80`, `tests/research-import.test.mjs:1-80`

## Connected to

- **owns:** `BASELINE_SECTION` convention, `imported` project provenance shape, and retry orchestration
- **owned-by:** frontend SPA
- **joins:** [Project](../workspace/project.md), [Paper Workspace](paper-workspace.md), [Private File Version](private-file-version.md)
- **looks-like-but-is-not:** `CreateProjectModal` (creates an empty `Planning` project with `progress: 0` and no baseline paper)

## If you change this

- **Hits:** `ImportResearchPage`, `tests/research-import.test.mjs`, `ResearchProject.imported` (`src/app/data/projects.ts:14`), and `ProjectsContext.saveImportedProject` (`src/app/context/ProjectsContext.tsx:37-44`)
- **Does not hit:** `supabase/functions/server/index.tsx` (reuses existing `/files` and `/kv/:key` routes)

## Surfaces

| Surface | Role |
| --- | --- |
| `ImportResearchPage` | collects title, stage, optional completion date/next step, and file or link |
| `tests/research-import.test.mjs` | verifies orchestration invariants with `node --test` |

## See

- Source: [src/app/utils/researchImport.ts](../../../src/app/utils/researchImport.ts)
- Source: [src/app/components/ImportResearchPage.tsx](../../../src/app/components/ImportResearchPage.tsx)
- Tests: [tests/research-import.test.mjs](../../../tests/research-import.test.mjs)
- Guidelines: [guidelines/Existing-Research-Import.md](../../../guidelines/Existing-Research-Import.md)
