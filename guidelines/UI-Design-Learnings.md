# Research Workspace: UI Design Learnings

This is the design record for the student research workspace. For the concise token contract, calibration dials, and anti-slop rules, see [`DESIGN.md`](../DESIGN.md). This document captures the rationale behind those decisions and what to verify before shipping.

## 1. Design around the work

- **Make the next step obvious.** For a new account, that’s **Create project**. For a returning researcher, it’s resuming a draft or finding an open task. Make the most useful action prominent rather than giving every action the same weight.
- **Simplify without hiding essentials.** The project workspace keeps seven clear destinations: **Overview, Your Paper, Tasks, Resources, Research AI, Activity, and Inbox**. Keep their names, order, and active state consistent.
- **Keep the paper, not the app, in focus.** The unified paper reader (`DocumentCanvasShell`) shows the actual document—PDF, DOCX, Markdown, or composed Unified Manuscript—with one clean toolbar for section title, page/zoom controls, and actions. Preserve section selection so users always know where they are.
- **Use disclosure for supporting details.** Version history, comments, Ask AI, and the section list should be easy to find without taking space from the current document. On wide windows, Sections and Comments/Ask AI sit alongside the paper; on narrow windows, show one pane at a time with an obvious way to reopen hidden panes.
- **Separate short tasks from long ones.** Creating a project, adding a version, or reviewing Paper Scraper chapter boundaries are focused dialogs with a clear **Cancel** action (`ModalShell`). Reading, co-authoring, or assembling a Unified Manuscript belongs in its own full view, not a cramped modal.
- **Meet researchers at their actual stage.** The [import flow](Existing-Research-Import.md) and **Paper Scraper** accept proposals, drafts, and finished manuscripts without forcing users to recreate their work. Keep original dates separate from import dates, preserve the original uploaded file immutably, and never invent chapters or infer progress from uploads.

## 2. Establish a recognizable visual system

The visual direction is warm ivory paper with charcoal text and a restrained ink-blue accent. A slightly darker beige separates navigation from the canvas. Dark mode uses warm charcoal surfaces and a lighter ink-blue accent. Serif titles evoke an academic paper without making labels or navigation harder to scan.

| Role | Light appearance | Use |
| --- | --- | --- |
| Workspace background | `#F7F5F0` | The canvas behind lists and panels |
| Card or dialog | `#FFFDF9` | Paper surfaces, grouped controls, dialogs |
| Main text | `#282725` | Titles and content |
| Primary action | `#35485F` | The main action in a view |
| Sidebar | `#EEE9E0` | Workspace-level navigation |
| Selected surface | `#E5EBF2` | Current destination or active control |

- **Use semantic tokens first.** The source of truth is [`src/styles/globals.css`](../src/styles/globals.css) and [`DESIGN.md`](../DESIGN.md). Always use semantic roles (`bg-card`, `bg-background`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `bg-accent`, `border-border`) instead of raw `bg-white`, `*-gray-*`, or `*-indigo-*` utilities.
- **Give type a job.** Use Newsreader (serif) for page and document titles. Use IBM Plex Sans with a system fallback for the interface. Keep metadata at `12px` (`text-xs`) minimum—never `text-[9px]`–`text-[11px]`—and use `tabular-nums` for counts, dates, and version numbers.
- **Use color sparingly and redundantly.** Ink blue signals selection or primary actions. Reserve green, amber, and red for real statuses, and always pair color with text or an icon. Render static metadata as quiet inline text separated by `·` rather than pill badges.
- **Follow system appearance by default.** Settings offers Light, Dark, or System and three browser-local palettes: Warm Paper, Neutral, and High Contrast. Check text, focus, and selected controls in light and dark mode. Do not recreate native window controls in the web app.
- **Keep illustration in a supporting role.** The paper illustration gives the sign-in and first-project screens character. It’s decorative and doesn’t carry instructions that would be lost to a screen reader.

## 3. Treat UI states as part of the design

| State | What the interface should do |
| --- | --- |
| First use | Say what belongs here and offer one useful next step. Don’t populate a fresh account with sample projects. |
| Loading | Show progress only while data is being fetched. Don’t flash “not found,” show zeros as confirmed totals, or use an artificial loading timer. |
| No search results | Explain that the current query or filters excluded results and offer **Clear filters** where useful. |
| Load failed | Say what could not load and provide **Retry**. Don’t present a failure as a genuinely empty account. |
| Save in progress | Keep the form understandable, prevent duplicate submissions, and show what is happening. |
| Save failed | Explain the failure and preserve the input so users can retry. Don’t create an empty file version or show a success toast. |
| Saved | Update the visible data from the saved result. Counts, recent activity, and the selected version should agree with the underlying records. |

**Product lesson:** A visible action is a promise. Every collaboration action (invitations, shared editing, comments/annotations), AI mode (Source-only vs. Research-assisted vs. Exploratory), and file version must faithfully reflect persisted state—never fake success, fabricate citations, or expose private storage paths.

- **Organize around the next action.** Put the dashboard’s resume action before the metrics. Keep the Reference Checker reachable even when project records fail to load.
- **Make filters visible and counts explainable.** Show search, field, sort, and status controls in the project list rather than hiding them behind a shortcut. Status counts reflect the other active filters, and loading or failed reads do not imply a count of zero.

## 4. Make navigation and controls accessible

- Keep the workspace sidebar visible by default on desktop and let users hide it for more reading space. Use a keyboard-accessible drawer at narrow widths.
- Keep project section URLs addressable so links, refresh, and browser Back work as expected. Mark the active destination programmatically as well as visually.
- Keep body copy, form labels, and control labels at least **14px** by default. Reserve **12px** (`text-xs`) as the strict floor for compact metadata and chart axes. Prefer **40–44 × 40–44 CSS px** targets for interactive web controls (`44px` on mobile).
- Aim for **4.5:1** contrast for normal text, including placeholders and less prominent metadata. Test both appearances and don’t use color as the only indication of state.
- Give icon buttons descriptive accessible names, associate inputs with labels, and communicate toggle, expanded, and current states. A visible keyboard focus ring should survive theming.
- Trap focus in modal dialogs, allow Escape when safe, and return focus to the control that opened the dialog or the logical next destination. Keep dialog controls visible at narrow heights and at higher zoom.
- Respect `prefers-reduced-motion`. Keep common work possible with a keyboard; don’t make drag-and-drop or pointer gestures the only way to complete it.

## 5. What to verify before shipping

- [ ] `node scripts/design-audit.mjs` reports zero token, contrast-class, or micro-typography violations.
- [ ] A brand-new account sees a clear first action. A network failure and a failed search each look different from that first-use state.
- [ ] Overview, Your Paper, Tasks, Resources, Research AI, Activity, Inbox, Personal Library, and modals share the semantic palette and controls in both Light and Dark modes.
- [ ] Long titles and labels, narrow desktop windows, mobile layouts, and browser zoom don’t make actions unreachable.
- [ ] Keyboard users can reach navigation, section and comment toggles, file upload, and dialog cancel/save. Test focus order, Escape, and returning focus.
- [ ] The paper remains usable with either or both panes closed. In a narrow window, users can switch panes and get back to the document.
- [ ] Save and upload failures leave drafts intact and don’t show success. The selected paper version, dashboard counts, and activity feed still match stored data after refresh.
- [ ] A second account cannot open a private file from the first account. Follow the live checks in the [README](../README.md).

Passing a build or a mocked endpoint check does not verify keyboard navigation, color contrast, responsive layout, or the deployed Supabase flow. Those need separate browser and live-account checks.

## 6. For the future macOS app

Keep the same workflow but adopt native conventions where they help: resizable split panes, a menu bar with discoverable commands, familiar keyboard shortcuts, system appearance, and a full-screen reading mode. Use native symbols and controls where appropriate. Don’t overload the web version with imitation title bars or window buttons.

Still future work outside the web workspace: native desktop packaging and offline-first sync.

## Sources

- [Carbon Design System — Empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/): distinguish first use, missing results, and errors; offer the next useful action.
- [Nielsen Norman Group — 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): show system status, keep options visible, and give users control and a way back.
- Apple Human Interface Guidelines — [Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos), [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars), [Split views](https://developer.apple.com/design/human-interface-guidelines/split-views), [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode), [Keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards), and [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).
- [W3C — WCAG 2.1](https://www.w3.org/TR/WCAG21/): test contrast, reflow, keyboard operation, focus, and accessible names with real workflows.
