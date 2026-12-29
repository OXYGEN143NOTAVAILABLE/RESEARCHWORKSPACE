# Research Workspace — Project Guidelines

This workspace follows a contract-first workflow so design, product behavior, and code quality stay consistent across sessions.

## Required Reading Before Editing

1. **Product context & invariants:** [`PRODUCT.md`](../PRODUCT.md)
2. **Design system contract, tokens & anti-slop rules:** [`DESIGN.md`](../DESIGN.md)
3. **UI learnings & accessibility verification checklist:** [`guidelines/UI-Design-Learnings.md`](UI-Design-Learnings.md)
4. **Existing research import rules:** [`guidelines/Existing-Research-Import.md`](Existing-Research-Import.md)
5. **Architecture & file map:** [`map/AGENTS.md`](../map/AGENTS.md)

## Engineering & UI Rules

- Use semantic CSS tokens (`bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `bg-accent`) rather than raw `bg-white`, `*-gray-*`, or `*-indigo-*` classes.
- Reuse shared primitives from `src/app/components/ui/WorkspacePrimitives.tsx` (`WorkspaceSectionHeader`, `WorkspaceEmptyState`, `FilterSegmentedBar`, `ModalShell`, `InlineMetaRow`) instead of re-implementing ad-hoc headers, empty states, or modal frames.
- Keep all body/form/control text readable (`>= 14px` default, `>= 12px` floor for metadata—never `text-[9px]`–`text-[11px]`).
- Verify Light mode, Dark mode, keyboard navigation, and mobile reflow before calling any UI change complete.

## Pre-Ship Verification

```bash
node scripts/design-audit.mjs
node --test tests/*.test.mjs
npm run lint && npm run build
```
