# Bringing Existing Research into Research Workspace

**Status: proposed.** The current app supports manual project creation, paper versions, and reference checks. It does not yet have a guided import flow. Restoring and verifying the deployed Supabase project, paper-record, and private file routes is a prerequisite for end-to-end import.

## First release

Offer **Bring in existing research** alongside **Start a new project**. Ask for the research title, current stage, and one existing file or web link. The next step and original completion date are optional. After a successful import, open **Your Paper** with the imported item ready to open.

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

## Release checks

- Import a proposal, an in-progress manuscript, and a completed manuscript without splitting any into chapters.
- Test both a file and a link; after refresh, verify the project, stage, and imported baseline are still present and that a later version doesn’t overwrite the baseline.
- Verify that a completed import is findable but excluded from active totals, and that an imported draft does not show a made-up completion percentage.
- Simulate a failed upload and a failed project save; verify that retry creates no duplicate project or version.
- Verify that a different account cannot read an imported private file.

Automatic chapter splitting, bulk folder import, and reconstructing a manuscript’s earlier version history are outside the first release.
