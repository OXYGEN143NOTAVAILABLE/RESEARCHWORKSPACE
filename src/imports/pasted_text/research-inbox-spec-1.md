Add a flexible “Research Inbox” / “Scratchpad” feature to the existing Student Research Workspace UI.

IMPORTANT:
Do not redesign the existing interface. Extend the current design system and interaction patterns. The Research Inbox should feel like a lightweight workspace for informal research, not another rigid document-management section.

CORE PURPOSE:
Give researchers a place to quickly save anything they encounter during research before deciding where it belongs.

Users should be able to save:
- Quick text notes
- Files
- PDFs
- Images
- Websites
- External links
- Google Docs / Sheets / Slides
- Research papers
- Videos or other useful references
- Ideas, questions, observations, and unfinished thoughts

The user should NOT be required to categorize or organize an item immediately.

1. RESEARCH INBOX

Add “Research Inbox” as an optional project workspace area.

The Inbox should communicate:
“Save it now. Organize it later.”

Allow users to quickly add:
- Note
- Link
- File
- External document

Keep the creation process lightweight.

For a quick note, allow the user to immediately type and save without requiring:
- Category
- Tags
- Formal title
- Assignment
- Destination folder

Generate reasonable metadata automatically where possible, but allow the user to edit it later.

2. FLEXIBLE ORGANIZATION

Do not force a single workflow.

Users should be able to:
- Leave an item in the Inbox
- Add tags later
- Categorize it later
- Move it to Resources
- Move it into Your Paper
- Attach it to a task
- Bookmark it
- Keep it as an informal note
- Delete it
- Leave it untouched

Avoid requiring users to choose a destination when saving something.

The system should support organization without imposing it.

3. PROMOTE / MOVE WORKFLOW

When an informal item becomes useful, provide contextual actions such as:

“Move to Resources”
“Add to Your Paper”
“Attach to Task”
“Bookmark”
“Add Tag”
“Keep in Inbox”

For example:

Research Inbox
→ Interesting Journal Article
→ Move to Resources → Related Literature

Or:

Research Inbox
→ Idea for Chapter 3
→ Attach to Task → Revise Methodology

The original item should not be duplicated unnecessarily. Treat these as relationships to the same underlying resource.

4. QUICK NOTES

Allow users to create lightweight notes directly inside the Inbox.

Example:

Title:
“Possible explanation for our methodology”

Content:
“Maybe compare the two existing approaches…”

The user should be able to leave the note unfinished.

Do not require every note to become an official document.

5. MIXED CONTENT

The Inbox should support mixed content rather than forcing everything into one file type.

Example:

┌────────────────────┐
│ Research Inbox     │
│                    │
│ + Quick Note       │
│ + Add Link         │
│ + Upload File      │
│                    │
│ ┌────────────────┐ │
│ │ Interesting    │ │
│ │ Research Paper │ │
│ │ PDF            │ │
│ └────────────────┘ │
│                    │
│ ┌────────────────┐ │
│ │ Idea: Chapter 3│ │
│ │ Quick Note     │ │
│ └────────────────┘ │
│                    │
│ ┌────────────────┐ │
│ │ Google Doc     │ │
│ │ Possible RRL   │ │
│ └────────────────┘ │
└────────────────────┘

Use the existing card/grid language where appropriate.

6. BOOKMARK RELATIONSHIP

Keep Bookmarks separate from Research Inbox.

Bookmark means:
“I want immediate personal access to this.”

Research Inbox means:
“I found or created this and may use it later.”

Allow an Inbox item to also be bookmarked.

Do not move or duplicate the item simply because it is bookmarked.

7. CONTEXTUAL ACTIONS

Use the existing preview panel for Inbox items.

When an item is selected, show:
- Title
- Type
- Preview when available
- Source
- Date saved
- Optional description
- Tags if added
- Related project
- Current location/context
- Actions

Actions should adapt to the item.

Examples:
- Open
- Preview
- Edit
- Move
- Attach to Task
- Bookmark
- Add Tag
- Delete

Do not show irrelevant actions.

8. ORGANIZATION SHOULD BE OPTIONAL

Do NOT force:
- Mandatory folders
- Mandatory categories
- Mandatory tags
- Mandatory descriptions
- Mandatory destinations

The system should support both highly organized researchers and messy researchers.

A user who wants a strict workflow can organize everything.

A user who wants to simply dump useful material into the Inbox should be able to do that too.

9. SMART SUGGESTIONS WITHOUT FORCING THEM

The interface may suggest organization based on context, but suggestions must remain optional.

Example:

“This looks related to Chapter 2.”
[Add to Chapter 2] [Dismiss]

Or:

“You already have 3 resources tagged Related Literature.”
[Add Tag] [Ignore]

Never automatically reorganize a user's research without their action.

10. SEARCH

Research Inbox content should remain searchable.

Search should be able to find:
- Notes
- Links
- Files
- Titles
- Descriptions
- Tags
- Source names

The user should not have to remember exactly where they saved something.

11. PROJECT CONTEXT

Research Inbox should belong to the current project when created inside a project.

However, preserve the possibility of a future personal/global research inbox if needed.

12. VISUAL DESIGN

Use the existing Student Research Workspace design system.

Keep:
- Existing typography
- Existing spacing
- Existing rounded cards
- Existing preview panel behavior
- Existing responsive behavior
- Existing animations
- Existing floating/radial interaction patterns

Give the Inbox a slightly more relaxed visual character than “Your Paper,” while remaining consistent with the application.

Do not make it look like a strict file-management system.

13. UX PRINCIPLE

The central philosophy is:

“Capture first. Organize when useful.”

The system should adapt to the researcher's workflow instead of forcing the researcher to adapt to the system.

A researcher may:
- Organize immediately
- Organize later
- Never organize
- Use tags heavily
- Use only bookmarks
- Work mostly from tasks
- Work mostly from Your Paper
- Keep a large informal collection

All of these workflows should remain valid.

Do not penalize users for having an unorganized Inbox.

14. RELATIONSHIPS

Treat Inbox items as reusable resources.

One item may simultaneously be:
- In Research Inbox
- Tagged as Related Literature
- Attached to a task
- Associated with Chapter 2
- Bookmarked by the user

These should be relationships to one item, not duplicate copies.

15. RESPONSIVE BEHAVIOR

Maintain the existing responsive system.

Desktop:
- Flexible grid/list presentation
- Existing left preview panel

Tablet:
- Reduced grid columns
- Adapt preview width

Mobile:
- Single-column content
- Bottom-sheet preview
- Easy quick-add controls

Ensure no horizontal overflow and keep primary actions accessible.

FINAL UX GOAL:

The Research Inbox should feel like a researcher’s personal workbench.

It is a place where users can freely collect ideas, notes, files, links, papers, and unfinished thoughts without being forced into a specific organizational system.

The application should provide structure when the user wants it, but never make organization a prerequisite for doing research.