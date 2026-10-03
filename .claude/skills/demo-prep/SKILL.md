---
name: demo-prep
description: Prepare this prototype for a client presentation / quotation demo — client name, colour theme, realistic seed data for their industry, demo accounts, and a final walkthrough of the flows that will be shown. Use when the user says "siapkan demo untuk klien X", "mau presentasi besok", "prepare the demo", or names a client and industry.
---

# demo-prep

Ask only what you can't infer: client name, industry, which modules will be shown,
and preferred language for the demo (default Bahasa Indonesia).

## 1. Brand (1 minute)

`apps/prototype/.env`:
```
VITE_APP_NAME=<Client / product name>
VITE_THEME=sky | navy | emerald | graphite
```
Pick the preset closest to the client's brand. A new preset = a block in
`packages/design-tokens/src/css/themes.css` (+ swatch in `apps/prototype/src/app/theme.tsx`
`COLOR_THEMES` and `customization.colors.<id>` in both `common.json`).

## 2. Data that feels like theirs

In each shown module's `mocks/<module>.mock.ts` seed: their product names, their
customers' industry, realistic Rupiah amounts, Indonesian cities, plausible
document numbers. Keep `faker.seed()` so "Reset data demo" restores the exact story.
Stage the story: e.g. one late order, one machine down, one QC failure — the demo
needs something to resolve.

## 3. Accounts

Demo roles in `mocks/users.ts` + `core/demo-accounts.ts` + `app:demo.<key>` in
`locales/*/app.json` (both languages). One account per role the client cares about.

## 4. Verify (this is when the slower checks are worth it)

```bash
pnpm check
pnpm test:e2e
```
Then walk the exact demo script in the browser in the demo language, from
"Reset data demo" on the login page. Fix anything that looks unfinished.

## 5. Share

- Local: `pnpm dev`. Static link: `pnpm build` → upload `apps/prototype/dist`
  (SPA rewrite to index.html). Mock data runs in the browser, no backend needed.
- Docker only if the user explicitly wants an image (see Dockerfile header).

Finish by giving the user a short demo script: login account → screens in order →
the "wow" moment on each.
