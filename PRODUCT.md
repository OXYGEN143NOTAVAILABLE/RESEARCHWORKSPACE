# Research Workspace — Product Context (`PRODUCT.md`)

## 1. Mission & Primary Audience

**Research Workspace** is an integrated academic research environment built primarily for **student thesis groups, graduate researchers, and faculty advisors** who co-author multi-chapter manuscripts, manage literature, validate citations, and collaborate on drafts.

It is an integrated research workflow—not a generic file cabinet and not an ungrounded chatbot.

---

## 2. Core User Workflows

1. **Workspace Dashboard (`HomePage`)**
   - Resume active manuscript work immediately, inspect project status, open **Personal Library**, launch **Reference Checker**, or create/import a research project.
2. **Personal Library & Paper Scraper (`PersonalLibrary`, `PaperScraperModal`)**
   - Store private source manuscripts (PDF, DOCX, Markdown, TXT).
   - Run **Paper Scraper** to extract text and detect chapters/sections (5-chapter thesis, 3-chapter proposal, IMRaD, or custom structure) with human review before importing into a project.
   - Preserve the original uploaded file immutably as an `Imported baseline`.
3. **Project Workspace (`ProjectWorkspace`) — 7 Destinations**
   - **Overview:** Project readiness summary, chapter progress, open tasks, recent activity, and quick links.
   - **Your Paper (`YourPaperTab`, `PaperWorkspace`, `UnifiedManuscriptView`):** Independent canonical chapter documents with version history, baseline restoration, unified Google Docs–style reader (`DocumentCanvasShell`), inline comments/annotations, and **Unified Manuscript** assembly with stale-composition detection and export.
   - **Tasks (`TasksTab`):** Actionable research milestones with status, due dates, priority, and section linkage.
   - **Resources (`ResourcesTab`):** Project references, external links, and imported bibliography items.
   - **Research AI (`ResearchAITab`):** Source-grounded assistant with 3 explicit modes (**Source-only**, **Research-assisted**, **Exploratory**) that cites supporting passages and distinguishes evidence from suggestions.
   - **Activity (`ActivityTab`):** Chronological team audit feed of uploads, chapter edits, comments, and task updates.
   - **Inbox (`InboxTab`):** Team collaboration notifications, invitations, review requests, and unread triage.
4. **Reference Checker (`ReferenceCheckerPage`, `CitationAccuracyPanel`)**
   - Deterministic default verification (Crossref/DataCite, DOI/URL checks, in-text vs. bibliography matching, deduplication, manuscript audit).
   - Optional, user-triggered **AI Citation Accuracy Analysis** with explicit scope and cost control.

---

## 3. Non-Negotiable Product Invariants

- **Privacy & Ownership:** Uploaded manuscripts remain private to authenticated owners and authorized project members.
- **Immutability & Recoverability:** Original uploaded files and historical chapter versions are never silently overwritten; previous manuscript compositions remain recoverable.
- **Source Grounding:** AI features must never fabricate citations or silently fill missing source evidence in Source-only mode.
- **Honest UI States:** First-use empty states, zero search results, loading states, and network errors must always look distinct and offer an honest recovery action. Never fabricate counts or claim actions succeeded when a save failed.
- **Incremental Adoption:** Researchers can bring in existing drafts at any stage without being forced to re-type or map every chapter upfront.

---

## 4. Technical Boundaries

- **Frontend:** React 18 + Vite + Tailwind CSS v4 + TypeScript (`src/app/`).
- **Backend:** Supabase Auth, Supabase Storage, and Supabase Edge Function (`make-server-a01f8da9`).
- **Design System Contract:** Governed by [`DESIGN.md`](DESIGN.md) and enforced by `node scripts/design-audit.mjs`.
