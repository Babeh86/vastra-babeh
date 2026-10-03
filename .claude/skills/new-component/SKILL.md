---
name: new-component
description: Add or port a reusable UI component into packages/ui or packages/platform-ui of this boilerplate (including components taken from another repo), wired for i18n, theming and the gallery. Use when the user says "tambah komponen", "ambil komponen X dari repo Y", "buat komponen kanban/chart/…". Not for a one-off page section (keep that inside the feature).
---

# new-component

## Before writing

- Check the catalog in AGENTS.md and `/design-system` — extend an existing
  component before adding a near-duplicate.
- Generic only: no feature imports, no fetching. Data in via props, events out
  via callbacks.

## Where

- `packages/ui/src/<group>/` — building blocks, data, charts, forms, manufacturing.
- `packages/platform-ui/src/shell|overlays/` — app frame, dialogs, page states.
- Export from the group's `index.ts` (and the package `index.ts` for a new group).

## Rules (porting from another repo = apply all of these)

1. **React 18**, `radix-ui` unified package, icons only from `@phosphor-icons/react`
   (map lucide-style names: ChevronLeft→CaretLeft, Trash2→Trash, …).
2. `cn` from `@ozwals/utils`; colours only via tokens (`bg-surface`, `text-muted-foreground`,
   `bg-primary`, `--tone-*`, `--chart-*`); radius via `--radius-*`. No hex in components.
3. **Text**: `const { t } = useTranslation("common")`, keys under `ui.<component>.*` in
   `apps/prototype/src/locales/{en,id}/common.json` (both languages). Offer a `labels`
   prop that overrides the defaults when the caller needs custom wording.
4. **Dates/numbers**: `useFormatterConfig()` / `getFormatterConfig().locale` — never `"id-ID"`.
5. Accessibility: real buttons for actions, `aria-label` on icon buttons, keyboard
   reachable (Enter/Space) for clickable cards.
6. Heavy deps (charts, editors, maps) are fine — pages are lazy-loaded; add the dep to
   the package's `package.json` with `pnpm --filter @ozwals/ui add <dep>`.

## Then

1. Add a demo to `apps/prototype/src/features/design-system/pages/DesignSystemPage.tsx`
   (section + translated title in `locales/*/gallery.json`).
2. Add the name to the catalog list in AGENTS.md.
3. `pnpm check` (≈12s). Look at it once in `pnpm dev` → `/design-system`.
