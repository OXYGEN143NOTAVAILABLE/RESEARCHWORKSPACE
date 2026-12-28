---
type: object
cluster: papers
universe: live
status: verified
verified_at: 2026-12-28
verified_commit: c17bb68
description: Client-side bibliography parser and public registry verifier (/reference-checker)
entity: src/app/utils/referenceChecks.ts
---

# Reference Checker

Standalone client-side utility at `/reference-checker` that parses URLs, DOIs, and plain-text citations (`references.ts`) and verifies them directly against public registries (`referenceChecks.ts`).

## Why this shape

Checks run directly from the browser with `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `redirect: 'error'`, and a 4.5s timeout (`src/app/utils/referenceChecks.ts:9`), so the Edge Function never acts as an open proxy to arbitrary URLs. Internal/local hostnames (`.local`, `.localhost`, `.internal`, `.test`, `.invalid`, `.onion`, `.example`) and URLs with ports or credentials are rejected (`src/app/utils/referenceChecks.ts:15-24`).

## Shape

- Route: `/reference-checker` → `ReferenceCheckerPage` (`src/app/routes.ts:32`).
- Parser (`src/app/utils/references.ts:4-48`): `REFERENCE_LIMIT = 25`, strips bullets/numbering, extracts `url`, `doi` (converting `dx.doi.org` / `doi.org` links into DOIs), or falls back to `citation`; deduplicates entries.
- Verifiers (`src/app/utils/referenceChecks.ts:26-137`):
  - **Website URLs:** Google Public DNS (`dns.google/resolve`, A + AAAA) and Wayback Machine (`archive.org/wayback/available`).
  - **DOIs:** Crossref (`api.crossref.org/works/:id`) falling back to DataCite (`api.datacite.org/dois/:id`), flagging retraction notices (`update-to` type `retraction`).
  - **Plain citations:** Crossref bibliographic title query (`query.bibliographic`, top 3 candidates, exact normalized title match ≥12 chars).
- Signal states: `'found' | 'missing' | 'review' | 'unavailable'` (`src/app/utils/references.ts:2`).

Citations: `src/app/routes.ts:32`, `src/app/utils/references.ts:1-48`, `src/app/utils/referenceChecks.ts:1-137`

## Connected to

- **owns:** bibliography parsing, deduplication, and public verification signals
- **owned-by:** frontend SPA (no server or KV persistence)
- **joins:** none at runtime (linked from `Sidebar` and recommended optionally by `guidelines/Existing-Research-Import.md`)
- **looks-like-but-is-not:** a server-side scraper (it never hits `make-server-a01f8da9` or fetches target web pages directly)

## If you change this

- **Hits:** `ReferenceChecker.tsx`, `references.ts`, and `referenceChecks.ts`
- **Does not hit:** `supabase/functions/server/index.tsx`, `kv_store_a01f8da9`, or `research-private-uploads`

## Surfaces

| Surface | Role |
| --- | --- |
| `ReferenceCheckerPage` | parses user-pasted references and renders verification signal cards |
| External public APIs | `dns.google`, `archive.org`, `api.crossref.org`, `api.datacite.org` |

## See

- Source: [src/app/utils/referenceChecks.ts](../../../src/app/utils/referenceChecks.ts)
- Source: [src/app/utils/references.ts](../../../src/app/utils/references.ts)
- Source: [src/app/components/ReferenceChecker.tsx](../../../src/app/components/ReferenceChecker.tsx)
