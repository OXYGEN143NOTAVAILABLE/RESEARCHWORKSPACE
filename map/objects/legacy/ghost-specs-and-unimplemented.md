---
type: object
cluster: legacy
universe: ghost
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Reference mockups in src/imports/ and features explicitly disclaimed as unimplemented
entity: src/imports/pasted_text/research-inbox-spec.md
---

# Ghost Specs and Unimplemented Features

Design/spec artifacts under `src/imports/` and capabilities explicitly noted as **not implemented** in `README.md` and `guidelines/Existing-Research-Import.md`.

## Why this shape

`src/imports/` contains raw reference material pasted into Figma Make, and `src/app/utils/api.ts:105` contains a forward-looking comment about Electron packaging. Marking them `ghost` stops future agents from treating unbuilt specs as live contracts.

## Shape

- **Raw reference imports (`src/imports/`):**
  - `src/imports/Student_Research_Workspace_System_Concept__1_.docx`
  - `src/imports/pasted_text/research-inbox-spec.md`, `research-inbox-spec-1.md`
  - `src/imports/image.png`, `image-1.png`, `image-2.png`
- **Explicitly unimplemented (`README.md`):**
  - Team invitations and shared editing (all KV records and files are strictly single-account scoped)
  - Text-anchored PDF annotations
  - Desktop / Electron packaging (comments in `api.ts:105` and `AuthContext.tsx:55` are placeholders only)
  - Migration or revocation of legacy **public** uploads in the old `uploads` bucket
  - Import of legacy records under the shared `anon` KV namespace
- **Out of scope for Research Import (`guidelines/Existing-Research-Import.md`):**
  - Automatic chapter splitting
  - Bulk folder import
  - Reconstructing earlier version history
  - Cleanup job for abandoned private file uploads if project creation never finishes

Citations: `README.md`, `guidelines/Existing-Research-Import.md:19,31`, `src/app/utils/api.ts:105`, `src/app/context/AuthContext.tsx:55`

## Connected to

- **owns:** future ideas and explicit product boundaries only
- **owned-by:** product design notes
- **joins:** none at runtime
- **looks-like-but-is-not:** `src/app/data/projects.ts` `members` array (UI display data; does not grant multi-user access)

## If you change this

- **Hits:** documentation only
- **Does not hit:** live runtime, KV schema, Storage buckets, or `make-server-a01f8da9`

## Surfaces

| Surface | Role |
| --- | --- |
| Product / design review | reference material only |

## See

- Disclaimers: [README.md](../../../README.md)
- Import scope: [guidelines/Existing-Research-Import.md](../../../guidelines/Existing-Research-Import.md)
