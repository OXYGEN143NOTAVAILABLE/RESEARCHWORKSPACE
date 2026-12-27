# Research Workspace: UI Design Learnings

This is the design record for the student research workspace. It captures what we learned from public UI guides, how we applied it here, and what to verify before calling a screen finished.

## 1. Design around the work

- **Make the next step obvious.** For a new account, that’s **Create project**. For a returning researcher, it’s resuming a draft or finding an open task. Make the most useful action prominent rather than giving every action the same weight.
- **Simplify without hiding essentials.** The project workspace keeps six familiar destinations: **Overview, Your Paper, Tasks, Resources, Activity, and Inbox**. Keep their names, order, and active state consistent.
- **Keep the paper, not the app, in focus.** A paper reader should show the actual document, not generated filler. Give it one toolbar with the current section title and reading controls. Preserve the section selection so users know where they are.
- **Use disclosure for supporting details.** Version history, comments, and the section list should be easy to find without taking space from the current document. On wide windows, Sections and Comments can sit alongside the paper; on narrow windows, show one pane at a time. Always give users an obvious way to reopen a hidden pane.
- **Separate short tasks from long ones.** Creating a project and adding a version are focused dialogs with a clear **Cancel** action. Reading or working through a paper belongs in its own view, not a modal.

## 2. Establish a recognizable visual system

The visual direction is **spruce and paper**: a deep green sidebar, warm light surfaces, restrained accents, and serif titles that evoke an academic paper without making form labels or navigation harder to scan.

| Role | Light appearance | Use |
| --- | --- | --- |
| Workspace background | `#F6F6EF` | The canvas behind lists and panels |
| Card or dialog | `#FFFEFA` | Paper surfaces, grouped controls, dialogs |
| Main text | `#21382F` | Titles and content |
| Primary action | `#285648` | The main action in a view |
| Sidebar | `#183832` | Workspace-level navigation |
| Selected surface | `#E3ECDF` | Current destination or active control |

- **Use semantic tokens first.** The source of truth is [`src/styles/globals.css`](../src/styles/globals.css). Prefer roles like `bg-card`, `text-foreground`, `bg-primary`, and `border-border` over new hex values. Some older blue and indigo utility names are compatibility aliases for the green palette, not a second brand palette.
- **Give type a job.** Use a serif for page and document titles. Use Plus Jakarta Sans with a system fallback for the interface. Make supporting copy readable instead of uniformly tiny, faint, or uppercase.
- **Use color sparingly and redundantly.** Green can communicate selection or action; reserve status colors for meanings such as an error or a warning. Pair them with text or an icon so no state depends on color alone.
- **Follow system appearance.** The signed-in workspace follows Light, Dark, or Auto through system preferences. Check text, controls, focus rings, and selected states in both appearances. Do not recreate native window controls in the web app.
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

**Product lesson:** A visible action is a promise. Don’t say invitations were sent when sharing isn’t implemented. Don’t present section comments as text-anchored annotations. A file version should represent a real upload or a valid external link, and internal files should be previewed or downloaded without exposing storage paths.

## 4. Make navigation and controls accessible

- Keep the workspace sidebar visible by default on desktop and let users hide it for more reading space. Use a keyboard-accessible drawer at narrow widths.
- Keep project section URLs addressable so links, refresh, and browser Back work as expected. Mark the active destination programmatically as well as visually.
- Keep body copy, form labels, and control labels at least **14px** by default. Reserve **12px** for compact badges and chart axes. Prefer **44 × 44 CSS px** targets for redesigned web controls. These are workspace design defaults, not a claim that every existing screen complies.
- Aim for **4.5:1** contrast for normal text, including placeholders and less prominent metadata. Test both appearances and don’t use color as the only indication of state.
- Give icon buttons accessible names, associate inputs with labels, and communicate toggle, expanded, and current states. A visible keyboard focus ring should survive theming.
- Trap focus in modal dialogs, allow Escape when safe, and return focus to the control that opened the dialog or the logical next destination. Keep dialog controls visible at narrow heights and at higher zoom.
- Respect reduced-motion settings. Keep common work possible with a keyboard; don’t make drag-and-drop or pointer gestures the only way to complete it.

## 5. What to verify before shipping

- [ ] A brand-new account sees a clear first action. A network failure and a failed search each look different from that first-use state.
- [ ] Overview, Your Paper, Tasks, Resources, Activity, and Inbox share the palette and controls in both appearances.
- [ ] Long titles and labels, narrow desktop windows, mobile layouts, and browser zoom don’t make actions unreachable.
- [ ] Keyboard users can reach navigation, section and comment toggles, file upload, and dialog cancel/save. Test focus order, Escape, and returning focus.
- [ ] The paper remains usable with either or both panes closed. In a narrow window, users can switch panes and get back to the document.
- [ ] Save and upload failures leave drafts intact and don’t show success. The selected paper version, dashboard counts, and activity feed still match stored data after refresh.
- [ ] A second account cannot open a private file from the first account. Follow the live checks in the [README](../README.md).

Passing a build or a mocked endpoint check does not verify keyboard navigation, color contrast, responsive layout, or the deployed Supabase flow. Those need separate browser and live-account checks.

## 6. For the future macOS app

Keep the same workflow but adopt native conventions where they help: resizable split panes, a menu bar with discoverable commands, familiar keyboard shortcuts, system appearance, and a full-screen reading mode. Use native symbols and controls where appropriate. Don’t overload the web version with imitation title bars or window buttons.

Still separate from this design pass: team invitations and shared editing, text-anchored PDF annotations, and desktop packaging.

## Sources

- [Carbon Design System — Empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/): distinguish first use, missing results, and errors; offer the next useful action.
- [Nielsen Norman Group — 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): show system status, keep options visible, and give users control and a way back.
- Apple Human Interface Guidelines — [Designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos), [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars), [Split views](https://developer.apple.com/design/human-interface-guidelines/split-views), [Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode), [Keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards), and [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).
- [W3C — WCAG 2.1](https://www.w3.org/TR/WCAG21/): test contrast, reflow, keyboard operation, focus, and accessible names with real workflows.
