---
type: object
cluster: papers
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Paper sections, version history, reader view, and comment threads
entity: src/app/components/PaperWorkspace.tsx
---

# Paper Workspace

Section-level manuscript tracker (`YourPaperTab`) and document reader (`PaperWorkspace`) storing version history under `paper:${projectId}` and section comment threads under `comments:${projectId}`.

## Why this shape

`PaperSection.versions` keeps the newest version at index `0` (`src/app/data/paper.ts:22`) so overview cards and section rows can read the active draft directly while retaining full restoreable history. Imported manuscripts get `importedBaseline: true`, which `paperVersionLabel()` displays as `"Imported baseline"` rather than `"Version 1"` (`src/app/data/paper.ts:15-17`).

## Shape

- Default section list (`SECTION_TITLES`, 9 sections) defined in `src/app/data/paper.ts:25-35` and instantiated in `src/app/context/AppStore.ts:21-23`.
- `PaperVersion` fields: `versionNumber`, `type` (`'file' | 'link'`), optional `fileType`, `url`, optional `fileId`, `uploadedBy`, `uploadedAt`, optional `changeNote`, optional `importedBaseline` (`src/app/data/paper.ts:3-13`).
- `YourPaperTab` (`src/app/components/YourPaperTab.tsx:44-100`) lists sections, opens `AddVersionModal`, restores older versions, and links filled sections to `/project/:id/paper/:sectionId`.
- `PaperWorkspace` (`src/app/components/PaperWorkspace.tsx`) renders section navigation, document body/preview, and comment threads; downloads private files via `getFile(fileId, controller.signal)` and temporary `URL.createObjectURL(blob)` revoked on cleanup (`src/app/components/PaperWorkspace.tsx:463-473`).
- Hooks: `usePaperSections(id)` (`paper:${id}`) and `usePaperComments(id)` (`comments:${id}`) (`src/app/context/AppStore.ts:28,31`).

Citations: `src/app/data/paper.ts:3-35`, `src/app/context/AppStore.ts:21-31`, `src/app/components/YourPaperTab.tsx:44-100`, `src/app/components/PaperWorkspace.tsx:463-473`

## Connected to

- **owns:** manuscript section structure, version ordering, and comment threads
- **owned-by:** [Project](../workspace/project.md)
- **joins:** [Private File Version](private-file-version.md), [Research Import](research-import.md)
- **looks-like-but-is-not:** text-anchored PDF annotations (not implemented; see [Ghost Specs and Unimplemented](../legacy/ghost-specs-and-unimplemented.md))

## If you change this

- **Hits:** `YourPaperTab`, `PaperWorkspace`, `AddVersionModal`, `ProjectWorkspace` (`OverviewTab` stats & continue-working card), `completeResearchImport` (`src/app/utils/researchImport.ts`), and `cleanPaperRecord` (`supabase/functions/server/index.tsx:43-57`)
- **Does not hit:** `PersonalLibrary` (`library:items`) or `ReferenceChecker`

## Surfaces

| Surface | Role |
| --- | --- |
| `YourPaperTab` | lists sections, adds versions, restores history |
| `PaperWorkspace` | previews files/links and manages section comment threads |
| `AddVersionModal` | validates and uploads new file versions or web links |

## See

- Source: [src/app/components/PaperWorkspace.tsx](../../../src/app/components/PaperWorkspace.tsx)
- Source: [src/app/components/YourPaperTab.tsx](../../../src/app/components/YourPaperTab.tsx)
- Source: [src/app/components/AddVersionModal.tsx](../../../src/app/components/AddVersionModal.tsx)
- Source: [src/app/data/paper.ts](../../../src/app/data/paper.ts)
