---
type: object
cluster: papers
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Opaque UUID file references backed by the private research-private-uploads Storage bucket
entity: supabase/functions/server/index.tsx
---

# Private File Version

An uploaded PDF, DOCX, or PPTX paper version represented by an opaque UUID `fileId` in KV and stored privately at `${userId}/${fileId}.${ext}` in Supabase Storage bucket `research-private-uploads`.

## Why this shape

Direct Storage URLs and raw `storagePath` values are stripped by `cleanPaperRecord()` on both `GET` and `PUT` for `paper:` keys (`supabase/functions/server/index.tsx:43-57`). Clients fetch bytes only through the authenticated `GET /files/:id` route, which searches strictly inside the caller's `${userId}` folder and returns a temporary `blob:` preview URL with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

## Shape

- Bucket constant: `research-private-uploads` (`supabase/functions/server/index.tsx:79`), created with `public: false` and `fileSizeLimit: 20 * 1024 * 1024` if missing (`:98-103`).
- Allowed MIME types: `pdf`, `docx`, `pptx` (`supabase/functions/server/index.tsx:80-84`).
- PDF magic check: rejects `.pdf` files whose first 5 bytes are not `%PDF-` (`supabase/functions/server/index.tsx:94-96`).
- Opaque ID regex: `fileIdPattern` UUID v4-shaped hex string (`supabase/functions/server/index.tsx:40`); filenames match `privateFilename` (`:41`).
- Frontend upload/download helpers: `uploadFile(file, expectedOwner?)` and `getFile(id, signal?)` (`src/app/utils/api.ts:44-55`).
- Client-side duplicate-upload guard: `AddVersionModal` stores `storedFileId` so retrying a failed KV save reuses the uploaded file (`src/app/components/AddVersionModal.tsx:30,74-75`); `ImportResearchPage` keeps `draft.version` for the same reason (`src/app/utils/researchImport.ts:27-41`).

Citations: `supabase/functions/server/index.tsx:40-57`, `supabase/functions/server/index.tsx:79-139`, `src/app/utils/api.ts:44-55`, `src/app/components/AddVersionModal.tsx:30,74-75`

## Connected to

- **owns:** private binary document storage and opaque ID resolution
- **owned-by:** [Edge Server](../backend/edge-server.md) and Supabase Storage (`research-private-uploads`)
- **joins:** [Paper Workspace](paper-workspace.md), [Research Import](research-import.md)
- **looks-like-but-is-not:** legacy public `uploads` bucket (unmigrated and not referenced by live server code; noted in `README.md`)

## If you change this

- **Hits:** `AddVersionModal`, `ImportResearchPage`, `PaperWorkspace` blob preview/download, and `cleanPaperRecord`
- **Does not hit:** `PersonalLibrary` file metadata records or external `type: 'link'` versions

## Surfaces

| Surface | Role |
| --- | --- |
| `AddVersionModal`, `ImportResearchPage` | upload files via `uploadFile()` and save returned `fileId` |
| `PaperWorkspace` | fetches bytes via `getFile()`, creates and revokes object URLs |
| `Edge Server` | enforces owner folder isolation, MIME/size/`%PDF-` checks, and `nosniff` |

## See

- Source: [supabase/functions/server/index.tsx](../../../supabase/functions/server/index.tsx)
- Source: [src/app/utils/api.ts](../../../src/app/utils/api.ts)
- Process: [paper-upload-and-preview](../../processes/paper-upload-and-preview.md)
