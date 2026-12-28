---
type: process
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Guided retry-safe flow converting an existing file or link into an imported project baseline
consumes:
  - ../objects/papers/private-file-version.md
  - ../objects/workspace/workspace-record.md
produces:
  - ../objects/papers/research-import.md
  - ../objects/workspace/project.md
  - ../objects/papers/paper-workspace.md
---

# existing-research-import

Turns an existing proposal, manuscript in progress, or completed paper (file or web link) into a project with an `Imported baseline` version, safely retryable across partial failures.

## Input → Movement → Output

The researcher supplies title, stage, optional completion date/next step, and either a file or HTTP(S) link on `/projects/import`. `completeResearchImport` runs four gated steps (check projects → prepare/upload baseline → save `paper:${id}` → publish project) and mutates the caller's `draft` ref so retries skip already-completed steps. On success the router navigates to `/project/:id?tab=paper`.

## Why this shape

Checking the project list before uploading avoids orphaned files during outages (`src/app/utils/researchImport.ts:25-26`). Saving the paper record before publishing the project guarantees that no project ever appears in the dashboard without its imported baseline, and `saveImportedProject` is idempotent on `imported.token` (`src/app/context/ProjectsContext.tsx:37-44`).

## Steps

1. `ImportResearchPage` validates fields and initializes an in-memory `attempt` ref (`id`, `token`, `importedAt`, `owner`) (`src/app/components/ImportResearchPage.tsx:39-60`).
2. `completeResearchImport` calls `operations.checkProjects()` first (`src/app/utils/researchImport.ts:25-26`).
3. If `!draft.version`, it either calls `operations.upload(source.file)` (file) or stores `source.url` (link), setting `importedBaseline: true` and `versionNumber: 1` (`src/app/utils/researchImport.ts:27-41`).
4. If `!draft.paperSaved`, it saves `BASELINE_SECTION` (`'imported-research'`) plus empty `SECTION_TITLES` sections (`src/app/utils/researchImport.ts:42-49`).
5. It constructs `ResearchProject` with `progress: status === 'Completed' ? 100 : null` and `imported` provenance metadata, then calls `operations.publish(project)` (`src/app/utils/researchImport.ts:50-65`).
6. `ImportResearchPage` navigates to `/project/${project.id}?tab=paper` (`src/app/components/ImportResearchPage.tsx:74`).

## If you change this

- **Hits:** `src/app/utils/researchImport.ts`, `src/app/components/ImportResearchPage.tsx`, `src/app/context/ProjectsContext.tsx:37-44`, and `tests/research-import.test.mjs`
- **Does not hit:** `supabase/functions/server/index.tsx` or `ReferenceChecker`

## Surfaces

| Surface | Role |
| --- | --- |
| `ImportResearchPage` | owns form inputs and in-memory retry draft |
| `tests/research-import.test.mjs` | runs 4 unit tests via `node --test` |

## See

- Objects: [research-import](../objects/papers/research-import.md), [project](../objects/workspace/project.md)
- Source: [src/app/utils/researchImport.ts](../../src/app/utils/researchImport.ts), [tests/research-import.test.mjs](../../tests/research-import.test.mjs)
