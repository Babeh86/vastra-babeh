---
name: new-module
description: Add a new feature module (CRUD screen, master data, document list) to this prototype boilerplate in minutes, following every repo convention. Use when the user asks for a new menu/module/page/screen like "buat modul pemasok", "tambah menu gudang", "add a suppliers screen". Not for adding a reusable UI component to packages/ (use new-component).
---

# new-module

Scaffold first, then customise. Never hand-write the 6+ files from scratch — the
generator wires i18n, mock, route, menu and permissions correctly every time.

## 1. Generate (seconds)

```bash
pnpm new:module <kebab-name> --id "<Label Indonesia>" --en "<English label>" [--icon <PhosphorIcon>]
```

It creates `features/<name>/{api,queries,schema}.ts`, `pages/<Name>Page.tsx`,
`mocks/<name>.mock.ts`, `locales/{en,id}/<name>.json`, and registers the module in
`core/i18n.ts`, `mocks/index.ts`, `app/router.tsx`, `app/navigation.tsx`.
`pnpm dev` hot-reloads; no restart. Icons: any `@phosphor-icons/react` name.

## 2. Customise to what the user described

Edit in this order so types guide you:

1. **Contract** `<name>.api.ts` — fields, endpoint list in the header comment
   (it doubles as quotation scope). Money/qty fractions = `Decimal` strings, never `number`.
2. **Mock** `mocks/<name>.mock.ts` — seed with realistic Indonesian data
   (`faker/locale/id_ID`, keep `faker.seed(n)`), business rules in `validate()`,
   every message via `s("id text", "en text")`.
3. **Schema** `<name>.schema.ts` — zod; messages are i18n keys (`"<ns>:errors.x"`).
4. **Page** — pick the floorplan that fits (P-02 list, P-04 object page, P-07
   terminal… see AGENTS.md rule 6) and reuse components from the catalog
   (`/design-system`) instead of new markup.
5. **Locales** — add every new string to BOTH `locales/en` and `locales/id`.

Permissions are `<camelName>.record.read|write`; admin (`*`) sees everything. Add
the codes to a demo user in `mocks/users.ts` if a non-admin role needs it.

## 3. Verify (fast only)

```bash
pnpm check        # typecheck + lint + i18n, ~12s
```

Then open the page in `pnpm dev` once. Do NOT run Docker. Run `pnpm test:e2e`
only if the user asks or before a demo — it is deliberately not part of the loop.

## Reference module

`features/customers` (simple CRUD) and `features/manufacturing` (multi-page, rules
in mock, terminal, kanban) — copy patterns from these, don't invent new ones.
