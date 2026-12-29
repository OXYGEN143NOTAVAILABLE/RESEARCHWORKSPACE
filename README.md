# Research Workspace

React/Vite frontend (`src/app`), with Supabase Auth and a Supabase Edge Function (`supabase/functions/server`) for account-scoped KV records and paper uploads. The frontend calls the backend through `src/app/utils/api.ts`.

## Run and check

Install dependencies with `pnpm install`, then use `pnpm dev` for local development or open the Make preview. Run `pnpm exec tsc --noEmit && pnpm build` before publishing.

Deploy `supabase/functions/server/index.tsx` from Make settings as the `make-server-a01f8da9` Edge Function, or use `supabase functions deploy make-server-a01f8da9 --project-ref <test-project-ref>` with the checked-in [config](supabase/config.toml). The public invocation path is `/functions/v1/make-server-a01f8da9`, matching the app’s internal route prefix; `server` is the source directory, not an extra URL segment. Browser requests send the signed-in user’s bearer token and, for JSON writes, `Content-Type: application/json`. The function must allow preflight for those headers and for `GET` and `PUT`. With gateway JWT verification enabled, unauthenticated `/health` returning `401` is expected.

There is no seeded account: use **Create account** with a test email and confirm it if required. A successful `/health` response checks routing only; use the signed-in browser smoke test to verify project reads and writes.

The workspace is not a public marketing site. Its built HTML includes `noindex, nofollow`, and the generated `robots.txt` disallows crawling. Neither replaces authentication. If a public landing page is added later, scope indexing, its canonical URL, sitemap, and Search Console to the public site only.

## Deploy on Render

This repository includes a Render Static Site Blueprint at [`render.yaml`](render.yaml) and pins Node `22` in [`.node-version`](.node-version).

- **Blueprint (recommended):** In Render, create a **New Blueprint Instance** pointing to this repository. Render reads `render.yaml` automatically.
- **Manual Static Site settings:**
  - **Build Command:** `npx -y pnpm@10.34.3 install --no-frozen-lockfile && npx -y pnpm@10.34.3 run build`
  - **Publish Directory:** `dist`
  - **Rewrite Rule:** `/*` → `/index.html` (required for client-side routes like `/projects`, `/project/:id`, `/commons`, and `/join-project`)
  - **Environment:** `NODE_VERSION=22`
- **Optional Supabase overrides:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key only; never set `SUPABASE_SERVICE_ROLE_KEY` or AI provider keys in frontend env vars). Defaults fall back to the existing project configuration in `src/app/lib/supabase.ts`.

### Supabase checklist after deploying

1. Add `https://<your-service>.onrender.com/**` (and the exact origin as Site URL if moving off Make) under **Authentication → URL Configuration → Redirect URLs**.
2. Ensure all three migrations under `supabase/migrations/` (`20260101000000_research_commons.sql`, `20260101000001_workspace_collaboration.sql`, `20260101000002_collaboration_polish.sql`) are applied to the target Supabase project.
3. Redeploy `make-server-a01f8da9` with all files in `supabase/functions/server/` (`index.tsx`, `kv_store.tsx`, `assistant.ts`, `paper-comments.ts`, `collaboration-helpers.ts`).
4. If using **Choose from Google Drive**, add `https://<your-service>.onrender.com` to Google Cloud OAuth **Authorized JavaScript origins** and the Picker API key referrer allowlist.

## Non-production QA fixtures

Create and confirm a dedicated account with a `research-qa+` email prefix. In the **non-production** Supabase SQL Editor, open [`supabase/qa/seed_workspace.sql`](supabase/qa/seed_workspace.sql), replace its placeholder with that exact account email, and run it manually. It appends three `[QA]` projects with paper links, tasks, resources, inbox notes, and activity under that account only; it neither resets projects nor grants anyone additional access. This is not a migration or an app feature. Upload your own synthetic PDF through the signed-in UI to verify private files. Existing metadata-only library entries must be re-uploaded if you need the file contents.

For local policy and seed checks, use the PGlite setup in the [Commons guide](guidelines/Research-Commons.md) and run `node --test tests/research-commons-db.test.mjs tests/qa-seed-db.test.mjs` with `COMMONS_TEST_PGLITE` set. Check the live test database separately and use a second account for the isolation checks below.

## Smoke test

1. Create an account, confirm the workspace is empty, and create a project. Refresh the project URL and verify the project is still there.
2. Open **Your Paper**, upload a test PDF to an empty section, and open its preview. Save a second version, expand the history, then restore the first version.
3. Add a comment and a task. Refresh and check that the saved comment, version history, task status, and dashboard counts match.
4. Sign in as a second account. It should not see the first account’s project or paper when opening the first account’s project URL. The first account’s opaque file ID should not retrieve a file for the second account.
5. At desktop and narrow widths, open a paper and toggle Sections and Comments. Verify the preview and the Download action still work. Check all six project tabs in both system appearances.

Paper versions use opaque file IDs. The authenticated file endpoint returns files for the owner or, with project context, an accepted collaborator requesting a file attached to that project. The reader creates a temporary browser preview rather than sharing a storage URL. Previously saved **private** paper uploads are resolved on read without returning their storage paths. Legacy **public** uploads weren’t migrated or revoked: re-upload any needed paper versions and review the old `uploads` bucket before using real research data. Old records under the shared `anon` KV namespace are not imported into private accounts.

## Paper collaboration setup

1. In a Supabase **test** project, first ensure the Make KV table and private upload bucket are available (the function creates the bucket on upload if needed). Apply the checked-in `20260101000001_workspace_collaboration.sql` migration, then redeploy `make-server-a01f8da9` and publish the updated frontend together. Do not point integration smoke tests at active research data.
2. Open a paper and use **Team** to generate an invite for a teammate’s email. Share the link yourself; the app does not send email. A second account must sign in with the same verified email to accept. Verify the wrong account cannot accept; revoke access in **Team** and check the revoked user can no longer load the project, records, or attached files. Invites expire after seven days if unused. Existing name-only roster entries do not grant access.
3. With both accounts, test adding a paper task, converting a comment to a task, opening a tagged comment from **Mentions**, and reopening anchored passages in a workspace draft or text-based PDF/DOCX. Image-only PDFs need a text layer. Shared projects expose paper, tasks, comments, and activity, not the owner’s Resources or Inbox. Drafts autosave and keep explicit snapshots; conflicting draft edits are rejected, not merged live.
4. For **Ask AI**, set the Edge Function secret `RESEARCH_AI_PROVIDER_KEYS` to a JSON object with whichever of `openai`, `anthropic`, and `gemini` are enabled. Check each configured provider in the deployed app using non-sensitive sample text. Only the question and reviewed excerpt are sent to the selected provider. Never put provider keys in frontend environment variables or commit them.
5. For **Choose from Google Drive**, create a Google Cloud project, enable the **Google Picker API** and **Google Drive API**, configure the Google OAuth consent screen (add test users while in Testing), and create a **Web application** OAuth client. Add the exact deployed site origin to **Authorized JavaScript origins**. Create a browser API key restricted to your site’s HTTP referrers and the Google Picker API. In Supabase Edge Function settings set `RESEARCH_GOOGLE_CLIENT_ID` to the OAuth client ID, `RESEARCH_GOOGLE_PICKER_KEY` to the restricted browser key, and `RESEARCH_GOOGLE_PROJECT_NUMBER` to the numeric project number (not the project ID), all from the same Google project. The browser uses the `drive.file` scope; the workspace saves the chosen link and title, not the OAuth token or document contents. Pasting a link works without Picker setup. Google Docs sharing permissions are still managed in Google.

Run `node --test tests/*.test.mjs` on Node 22+ (set `COMMONS_TEST_PGLITE` as above for database tests). The local tests use mocked AI responses; they do not validate live keys or Google credentials.

## Bring in existing research

Open **Projects → Bring in existing research** to import one whole proposal, draft, or completed manuscript as a file or link. The flow opens **Your Paper** with an **Imported baseline**. You can still add files manually with **Your Paper → Add version**. The Reference Checker reviews public citations separately; it doesn’t ingest the manuscript or infer progress.

The flow uses the existing Supabase project, paper, and private file routes. See the [import workflow and release checks](guidelines/Existing-Research-Import.md). Run the import flow tests with `node --experimental-strip-types --test tests/research-import.test.mjs` (Node 22+).

## Research Commons

Signed-in members can discover and cite opt-in research links, bookmark them in **Commons → Saved**, and publish, edit, or unpublish their own listings. Commons does not read private workspace records or upload copies of papers. It uses new Supabase tables and does not require a new Edge Function deployment.

Apply the [Commons database migration and verification steps](guidelines/Research-Commons.md) before enabling this branch for real users.

## UI references

### Appearance and reference checks

- **Settings → Appearance** selects Light, Dark, or System and Warm Paper, Neutral, or High Contrast. It is a browser preference, not an account setting.
- **Reference Checker** accepts mixed bibliographies (one entry per line, up to 25 unique entries). In a project, open **Resources → Check references** to review results and import selected links. The paste and evidence stay in view state; only imported links are saved to the project.
- Browser lookups use [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) for registrations and citation suggestions, [DataCite](https://support.datacite.org/docs/api-get-doi) for additional DOI coverage, [Google Public DNS](https://developers.google.com/speed/public-dns/docs/doh/json) for hostname evidence, and the [Wayback availability API](https://archive.org/help/wayback_api.php) for snapshots. The checker does not request arbitrary URLs, submit new archive captures, inspect the live page for empty content, or assign trust scores. A citation match is a suggestion. Only paste public references; checks may send citation text, DOI, host, or URL path to those providers. URL query strings and fragments are not forwarded to providers.
- Test while signed in with `https://example.org/`, `10.1038/nature14539`, and a citation without an identifier. Verify distinct signals and duplicate removal. A missing provider response should appear as unavailable, not as evidence that a site is fake. Project imports require the existing Supabase KV routes to be deployed; verify imported links persist after refresh.

See [UI Design Learnings](guidelines/UI-Design-Learnings.md) for the project’s design decisions, visual system, and review checklist.

- [Carbon Design System: Empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/): distinguish first use from loading, errors, and filtered results. Give a first-time researcher a clear next step without adding sample data.
- [Nielsen Norman Group: 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): keep main destinations visible on desktop, make the current location clear, and show system feedback in context.
- [WCAG 2.1](https://www.w3.org/TR/WCAG21/): use keyboard focus indicators, readable contrast, and programmatic labels. Redesigned controls aim for at least 44px targets.
- [Apple HIG: Split views](https://developer.apple.com/design/human-interface-guidelines/split-views) and [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars): give the document its own toolbar, keep Sections and Comments optional, and show one pane at a time on narrow windows.
