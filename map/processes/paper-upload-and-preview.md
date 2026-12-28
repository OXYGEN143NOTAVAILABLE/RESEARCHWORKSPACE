---
type: process
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Uploading PDF/DOCX/PPTX versions privately and reading PDFs and DOCX files in the browser
consumes:
  - ../objects/backend/edge-server.md
  - ../objects/workspace/auth-session.md
produces:
  - ../objects/papers/private-file-version.md
  - ../objects/papers/paper-workspace.md
---

# paper-upload-and-preview

Uploads a paper file into the caller's private Storage folder, saves an opaque UUID `fileId` in `paper:${projectId}`, and streams bytes back to the authenticated browser for local previews and downloads.

## Input → Movement → Output

A user picks a PDF, DOCX, or PPTX file (≤20 MB) in `AddVersionModal` or `ImportResearchPage`. `api.uploadFile` posts multipart form data to `/files`; the server validates size, extension, and `%PDF-` signature, stores it at `${userId}/${uuid}.${ext}` in `research-private-uploads`, and returns `{ id }`. On preview, `PaperWorkspace` fetches `/files/:id` with the Bearer JWT and creates a temporary object URL revoked on unmount.

## Why this shape

No signed or public Storage URL ever leaves the server, preventing link-sharing leaks across accounts. Returning `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff` prevents caching private drafts or MIME-sniffing uploads (`supabase/functions/server/index.tsx:135-136`).

## Steps

1. Client validates non-empty PDF/DOCX/PPTX ≤20 MB (`src/app/components/AddVersionModal.tsx:52-62` or `src/app/components/ImportResearchPage.tsx:44-47`).
2. `uploadFile(file, expectedOwner?)` sends `POST /files` with `FormData` (`src/app/utils/api.ts:44-50`).
3. Edge Function ensures `research-private-uploads` exists with `public: false`, checks `%PDF-` header for PDFs, uploads to `${userId}/${crypto.randomUUID()}.${extension}`, and returns `201 { id }` (`supabase/functions/server/index.tsx:86-116`).
4. Client caches `storedFileId` (or `draft.version`) so retrying a failed KV save does not re-upload (`src/app/components/AddVersionModal.tsx:74-75`).
5. Client writes the updated `PaperSection[]` to `paper:${projectId}`; `cleanPaperRecord` keeps `url: ""` and `fileId` (`supabase/functions/server/index.tsx:43-57`).
6. `PaperWorkspace` retrieves the bytes with `getFile(fileId, controller.signal)` and creates a temporary object URL for downloading the original. It revokes the URL on cleanup.
7. `PaperFilePreview` renders PDFs with a local PDF.js worker and DOCX previews with Mammoth and DOMPurify. The DOCX view reformats document content for reading rather than replicating Word pagination. PPTX versions are download-only. Linked documents open at their source.

## If you change this

- **Hits:** `AddVersionModal`, `ImportResearchPage`, `PaperWorkspace`, `cleanPaperRecord`, and `/files` handlers in `supabase/functions/server/index.tsx`
- **Does not hit:** `PersonalLibrary` or external `type: 'link'` paper versions

## Surfaces

| Surface | Role |
| --- | --- |
| `AddVersionModal`, `ImportResearchPage` | validate and upload files |
| `PaperWorkspace` | fetches blob and renders preview/download |
| `research-private-uploads` | stores private bytes under `${userId}/` |

## See

- Objects: [private-file-version](../objects/papers/private-file-version.md), [paper-workspace](../objects/papers/paper-workspace.md)
- Source: [supabase/functions/server/index.tsx](../../supabase/functions/server/index.tsx), [src/app/components/PaperWorkspace.tsx](../../src/app/components/PaperWorkspace.tsx)
