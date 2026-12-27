# Bringing Existing Research into Research Workspace

**Status: implemented in the app.** The guided flow uses the existing Supabase project, paper-record, and private file routes. Those routes must be deployed and working for a live import; frontend or mocked checks do not verify live storage.

## First release

Choose **Bring in existing research** from Projects or the dashboard. Enter the research title, current stage, and one file (PDF, DOCX, or PPTX up to 20 MB) or web link. The next step is optional; a completed project can also include its original completion date. After a successful import, **Your Paper** opens with the baseline ready to open.

| What the researcher brings | Expected behavior |
| --- | --- |
| Proposal or notes | Attach the existing material and capture the next step if the researcher supplies one. Don’t require manuscript sections. |
| Work in progress | Accept a whole manuscript as one item. Let the researcher organize chapters later. Offer the Reference Checker as a separate, optional step for public bibliographies. |
| Completed research | Keep the final manuscript and any supplied completion date findable. Mark the project completed so it does not appear in active-work totals. |

## Version history and storage

- Label the imported item **Imported baseline**, not **First draft**. Record when it was imported separately from any original dates the researcher provides. Leave unknown dates unset.
- Treat the stage as the researcher’s choice. Do not infer completion from section count, file count, or file format.
- Use the existing account-scoped project records and private paper-file flow. A linked document stays at its original location with its original access permissions; linking is not copying.
- If upload or saving fails, keep the researcher’s input available, identify what failed, and allow a retry without duplicate projects or versions. Don’t report success until the project and baseline are saved.
- Retry state lives on the open import page. Don’t close or reload it during a retry. If an upload succeeds but the project is never saved, an unreferenced private file can remain; the import does not currently include an abandoned-upload cleanup job.

## Release checks

- Import a proposal, an in-progress manuscript, and a completed manuscript without splitting any into chapters.
- Test both a file and a link; after refresh, verify the project, stage, and imported baseline are still present and that a later version doesn’t overwrite the baseline.
- Verify that a completed import is findable but excluded from active totals, and that an imported draft does not show a made-up completion percentage.
- Simulate a failed upload and a failed project save; verify that retry creates no duplicate project or version.
- Verify that a different account cannot read an imported private file.

Automatic chapter splitting, bulk folder import, and reconstructing a manuscript’s earlier version history are outside the first release.
