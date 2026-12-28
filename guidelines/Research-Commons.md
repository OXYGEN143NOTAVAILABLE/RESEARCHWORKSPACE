# Research Commons

The first release is link-only and visible to signed-in members. A publication is a separate listing containing an explicitly entered HTTPS permalink, title, author credit, field, type, abstract, optional year, and declared reuse terms. The app never copies a private project, stored paper, notes, comments, or version history. Commons remains `noindex` with the rest of the workspace.

## Deploy and verify

1. Apply `supabase/migrations/20260101000000_research_commons.sql` to the target Supabase project, using its authenticated migration workflow or SQL Editor. Review the migration in staging first. Do not replace or alter the existing workspace KV tables. No new Edge Function is required.
2. Sign in as account A, publish a public DOI/repository permalink, and confirm its detail URL opens after refresh. Check keyword search, type filter, citation copy, and **My publications**.
3. Sign in as account B, find A’s work, and add it to **Saved**. B must not be able to edit or change the visibility of A’s listing, read A’s bookmarks, or read the visibility log. Signed-out requests must not receive listing data.
4. Unpublish the listing as A. Confirm it disappears from Discover and B’s direct detail link no longer opens it. B can remove the unavailable item from Saved. A can still view, edit, and republish the listing. Unpublishing does not change permissions at the external source.

## Where to make changes

- `src/app/features/commons/model.ts`: metadata types, labels, permalink validation, and citation rendering.
- `src/app/features/commons/repository.ts`: the only feature module that talks to Supabase. The route pages depend on this module rather than calling tables directly.
- `src/app/features/commons/routes.ts` and the three route pages: routing, discovery, and forms. The workspace integrates the feature through its route list, the sidebar’s **Community** group, and the opt-in **Publish a public link** entry point. The header label follows the sidebar configuration. These hooks can be removed without changing project storage.
- The migration owns the Commons tables, constraints, grants, indexes, and row-level security. Use a new migration for database changes after deployment. If publication fields or reuse options change, update both the frontend model and database constraints.

Run `node --test tests/research-commons.test.mjs` for link and citation checks. To test database policies without production credentials, install `@electric-sql/pglite@0.6.4` in a temporary directory and run `COMMONS_TEST_PGLITE=/absolute/path/to/node_modules/@electric-sql/pglite/dist/index.js node --test tests/research-commons-db.test.mjs`. The database test runs the actual migration with simulated Supabase roles; still run the two-account smoke test against the target deployment.

## Privacy and visibility

The database restricts listings to signed-in members, restricts edits to the original publisher, and keeps bookmarks owner-only. `commons_visibility_events` records publication, unpublication, and republication timestamps and is not readable by members. **Saved** is a separate Commons shelf, not a copy into the private Personal Library, so a withdrawn item stops exposing its metadata to other members.

Use public permalinks without query parameters, fragments, or secret path tokens. Link validation is not a promise that the external source is open, trustworthy, or peer-reviewed. No hosted papers, reporting, moderation queue, anonymous access, public indexing, or automated trust scoring are included.
