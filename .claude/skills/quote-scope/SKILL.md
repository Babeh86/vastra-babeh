---
name: quote-scope
description: Turn this prototype into a scope document for a quotation — modules, screens, API endpoints, roles/permissions, business rules, integrations and an effort estimate — derived from the code, not guessed. Use when the user asks "buatkan scope untuk quotation", "estimasi pengerjaan", "lampiran teknis", "berapa man-day".
---

# quote-scope

The prototype already encodes the scope; read it rather than re-asking the user.

## Collect (from code)

| What | Where |
|---|---|
| Modules & screens | `app/navigation.tsx`, `app/router.tsx`, `features/*/pages/*Page.tsx` (+ `@floorplan` type) |
| API contract | header comment + functions in `features/*/*.api.ts` |
| Business rules | `validate()` and `conflict(...)` / `invalid(...)` in `mocks/*.mock.ts` |
| Roles & permissions | `mocks/users.ts`, `permission:` in navigation, `requireAuth(request, "...")` |
| Integrations shown as mock | anything faked that needs a real system (payment, WhatsApp, e-Faktur, scanner, camera, printer) |
| i18n | languages in `locales/` |

## Estimate

Per screen, by floorplan, then adjust for rules and integrations:

| Item | Frontend | Backend |
|---|---|---|
| P-02 list + form (CRUD) | 1–1.5 md | 1–1.5 md |
| P-04 object page / document with lines | 2–4 md | 2–4 md |
| P-07 terminal / scan flow | 2–3 md | 1–2 md |
| P-01 / P-06 dashboard, charts | 1–3 md | 1–2 md |
| Each non-trivial business rule (state machine, stock, approval) | 0.5 | 0.5–2 md |
| Each external integration | 0.5–1 md | 2–5 md |

Add QA (≈20%), PM/analysis (≈15%), and a risk buffer for unclear rules (10–25%).
State the assumptions explicitly; md = man-day.

## Output

A document (ask where: markdown in `docs/`, or the team's doc tool) with:
1. Ringkasan solusi, 2. Daftar modul & layar, 3. Peran & hak akses,
4. Aturan bisnis utama, 5. Integrasi, 6. Kontrak API (tabel endpoint),
7. Estimasi (tabel per modul + total), 8. Asumsi & di luar scope.
Write it in the language the user uses (default Bahasa Indonesia).
