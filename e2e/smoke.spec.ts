/**
 * Main flows, both languages. Thin on purpose: "does the core still work",
 * not a feature suite. Selectors use roles + translated names so styling
 * changes don't break it — a broken translation does, which is the point.
 */
import { expect, test, type Page } from "@playwright/test";

const T = {
  id: { signIn: "Masuk", customers: "Pelanggan", newCustomer: "Pelanggan baru", save: "Simpan", code: "Kode", name: "Nama", inUse: /sudah dipakai/, added: "Pelanggan ditambahkan",
        production: "Produksi", kitIncomplete: /Kitting belum lengkap/, report: "Laporkan hasil", exceeds: /Melebihi qty/, reported: /Dilaporkan: 1 baik/,
        woSelect: "Work order", saveInspection: "Simpan inspeksi", failed: /GAGAL/, account: /Buka menu akun/ },
  en: { signIn: "Sign in", customers: "Customers", newCustomer: "New customer", save: "Save", code: "Code", name: "Name", inUse: /already in use/, added: "Customer added",
        production: "In production", kitIncomplete: /Kitting is incomplete/, report: "Report output", exceeds: /Exceeds the quantity/, reported: /Reported: 1 good/,
        woSelect: "Work order", saveInspection: "Save inspection", failed: /FAILED/, account: /Open account menu/ },
} as const;

async function login(page: Page, lang: "id" | "en") {
  await page.goto("/login");
  await page.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem("ozwals_language", l);
  }, lang);
  await page.goto("/login");
  await page.getByRole("button", { name: /^Admin/ }).first().click();
  await page.waitForURL("/");
}

const toast = (page: Page) => page.locator("[data-sonner-toast]");

for (const lang of ["id", "en"] as const) {
  const t = T[lang];

  test.describe(`[${lang}]`, () => {
    test.beforeEach(async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await login(page, lang);
      expect(errors).toEqual([]);
    });

    test("customers: list, server validation, create", async ({ page }) => {
      await page.goto("/customers");
      await expect(page.getByRole("heading", { level: 1, name: t.customers })).toBeVisible();
      await page.getByRole("button", { name: t.newCustomer }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox", { name: t.code }).fill("CUST-004");
      await dialog.getByRole("textbox", { name: t.name }).fill("PT Smoke Test");
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(dialog.getByText(t.inUse)).toBeVisible();
      await dialog.getByRole("textbox", { name: new RegExp(t.code) }).fill("CUST-900");
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(toast(page).filter({ hasText: t.added })).toBeVisible();
    });

    test("work orders: kanban refuses production before kitting", async ({ page }) => {
      await page.goto("/manufacturing/work-orders");
      await page.getByText("WO-2610-002").dragTo(page.getByRole("region", { name: t.production }));
      await expect(toast(page).filter({ hasText: t.kitIncomplete })).toBeVisible();
    });

    test("operator terminal: rejects over-report, accepts valid report", async ({ page }) => {
      await page.goto("/manufacturing/terminal?wo=wo-1");
      const key = (k: string) => page.locator("button", { hasText: new RegExp(`^${k}$`) }).first();
      await key("9").click();
      await page.getByRole("button", { name: t.report }).click();
      await expect(page.getByText(t.exceeds)).toBeVisible();
      await page.getByRole("button", { name: "Clear" }).click();
      await key("1").click();
      await page.getByRole("button", { name: t.report }).click();
      await expect(toast(page).filter({ hasText: t.reported })).toBeVisible();
    });

    test("quality: out-of-spec inspection fails", async ({ page }) => {
      await page.goto("/manufacturing/quality");
      await page.getByLabel(t.woSelect).selectOption({ index: 1 });
      const inputs = page.locator('input[inputmode="decimal"]');
      await inputs.nth(0).fill("2450.2");
      await inputs.nth(1).fill("2453");
      await page.getByRole("button", { name: t.saveInspection }).click();
      await expect(toast(page).filter({ hasText: t.failed })).toBeVisible();
    });
  });
}
