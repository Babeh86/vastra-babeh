/**
 * Main flows, both languages. Thin on purpose: "does the core still work",
 * not a feature suite. Selectors use roles + translated names so styling
 * changes don't break it — a broken translation does, which is the point.
 */
import { expect, test, type Page } from "@playwright/test";

const T = {
  id: {
    signIn: "Masuk", customers: "Pelanggan", newCustomer: "Pelanggan baru", save: "Simpan", code: "Kode", name: "Nama", inUse: /sudah dipakai/, added: "Data ditambahkan",
    ppicTitle: "Order Request", productionTitle: "Work Order Saya", purchaseTitle: "Purchase Request", accountingTitle: "Piutang (AR)",
    positionsTitle: "Jabatan Operator",
    newPosition: "Jabatan baru",
    addWorkstationRate: "Tambah tarif workstation",
    priceHistoryTitle: "Riwayat harga beli",
    reservationsTitle: "Stok tercadang",
    marginWarning: "Margin ≤ 0",
    sellPriceLabel: "Harga jual",
    deleteTitle: "Hapus data ini?",
    deleteConfirm: "Hapus",
    inUseTitle: "Data masih dipakai",
    deactivate: "Nonaktifkan",
    settingsTitle: "Pengaturan",
    tabPurchase: "Pembelian", tabProduction: "Produksi", tabAccounting: "Akuntansi",
    purchasePriceVariance: "Peringatan selisih harga", overhead: "Overhead pabrik", reimbursement: "Kategori reimbursement",
    dashboard: "Selamat datang", account: /Buka menu akun/,
  },
  en: {
    signIn: "Sign in", customers: "Customers", newCustomer: "New customer", save: "Save", code: "Code", name: "Name", inUse: /already in use/, added: "Record added",
    ppicTitle: "Order Request", productionTitle: "My Work Orders", purchaseTitle: "Purchase Request", accountingTitle: "Receivables (AR)",
    positionsTitle: "Operator Positions",
    newPosition: "New position",
    addWorkstationRate: "Add workstation rate",
    priceHistoryTitle: "Purchase price history",
    reservationsTitle: "Reserved stock",
    marginWarning: "Margin is at or below 0",
    sellPriceLabel: "Sell price",
    deleteTitle: "Delete this record?",
    deleteConfirm: "Delete",
    inUseTitle: "Record is in use",
    deactivate: "Deactivate",
    settingsTitle: "Settings",
    tabPurchase: "Purchase", tabProduction: "Production", tabAccounting: "Accounting",
    purchasePriceVariance: "Price variance warning", overhead: "Factory overhead", reimbursement: "Reimbursement categories",
    dashboard: "Welcome", account: /Open account menu/,
  },
} as const;

async function login(page: Page, lang: "id" | "en") {
  await page.goto("/login");
  await page.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem("ozwals_language", l);
  }, lang);
  await page.goto("/login");
  await page.getByRole("button", { name: /Superadmin/ }).first().click();
  await page.waitForURL("/");
}

/** Login sebagai akun demo tertentu (mis. /PPIC/, /Production/). */
async function loginAs(page: Page, account: RegExp, lang: "id" | "en" = "id") {
  await page.goto("/login");
  await page.evaluate((l) => {
    localStorage.clear();
    localStorage.setItem("ozwals_language", l);
  }, lang);
  await page.goto("/login");
  await page.getByRole("button", { name: account }).first().click();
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
      await page.goto("/master/customers");
      await expect(page.getByRole("heading", { level: 1, name: t.customers })).toBeVisible();
      await page.getByRole("button", { name: t.newCustomer }).click();
      const dialog = page.getByRole("dialog");
      const code = dialog.locator("input").first();
      const name = dialog.locator("input").nth(1);
      await code.fill("CUST-004");
      await name.fill("PT Smoke Test");
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(dialog.getByText(t.inUse)).toBeVisible();
      await code.fill("CUST-900");
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(toast(page).filter({ hasText: t.added })).toBeVisible();
    });

    test("dashboard is the first page after login", async ({ page }) => {
      await expect(page.getByRole("heading", { level: 1, name: new RegExp(t.dashboard) })).toBeVisible();
    });

    test("ppic: order requests load", async ({ page }) => {
      await page.goto("/ppic/order-requests");
      await expect(page.getByRole("heading", { level: 1, name: t.ppicTitle })).toBeVisible();
    });

    test("production: work orders load", async ({ page }) => {
      await page.goto("/production/work-orders");
      await expect(page.getByRole("heading", { level: 1, name: t.productionTitle })).toBeVisible();
    });

    test("purchase: requests load", async ({ page }) => {
      await page.goto("/purchase/requests");
      await expect(page.getByRole("heading", { level: 1, name: t.purchaseTitle })).toBeVisible();
    });

    test("accounting: receivables load", async ({ page }) => {
      await page.goto("/accounting/invoices");
      await expect(page.getByRole("heading", { level: 1, name: t.accountingTitle })).toBeVisible();
    });

    test("master: operator positions create with workstation override", async ({ page }) => {
      await page.goto("/master/positions");
      await expect(page.getByRole("heading", { level: 1, name: t.positionsTitle })).toBeVisible();
      await page.getByRole("button", { name: t.newPosition }).click();
      const dialog = page.getByRole("dialog");
      await dialog.locator("input").nth(0).fill("OP-TEST");
      await dialog.locator("input").nth(1).fill("Operator Uji");
      await dialog.getByRole("button", { name: t.addWorkstationRate }).click();
      await page.waitForTimeout(400);
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(toast(page).filter({ hasText: t.added })).toBeVisible();
      await expect(page.getByText("OP-TEST")).toBeVisible();
    });

    test("settings: new tabs render (purchase, production, accounting)", async ({ page }) => {
      await page.goto("/settings");
      await expect(page.getByRole("heading", { level: 1, name: t.settingsTitle })).toBeVisible();
      await page.getByRole("button", { name: t.tabPurchase, exact: true }).click();
      await expect(page.getByText(t.purchasePriceVariance)).toBeVisible();
      await page.getByRole("button", { name: t.tabProduction, exact: true }).click();
      await expect(page.getByText(t.overhead)).toBeVisible();
      await page.getByRole("button", { name: t.tabAccounting, exact: true }).click();
      await expect(page.getByText(t.reimbursement)).toBeVisible();
    });

    test("master: part detail shows price history and reservations", async ({ page }) => {
      await page.goto("/master/parts");
      await page.locator("table tbody tr").first().click();
      await expect(page.getByText(t.priceHistoryTitle)).toBeVisible();
      await expect(page.getByText(t.reservationsTitle)).toBeVisible();
    });

    test("master: part with negative margin shows a warning", async ({ page }) => {
      await page.goto("/master/parts");
      await page.locator("table tbody tr").first().click();
      const dialog = page.getByRole("dialog");
      // "Harga jual" is the sell-price DecimalField
      const sell = dialog.getByLabel(t.sellPriceLabel);
      await sell.fill("1000");
      await expect(dialog.getByText(t.marginWarning)).toBeVisible();
    });

    test("master: deleting a record in use offers deactivate", async ({ page }) => {
      await page.goto("/master/customers");
      const firstRow = page.locator("table tbody tr").first();
      await firstRow.getByRole("button").last().click();
      await page.getByRole("menuitem").nth(1).click();
      await page.getByRole("dialog").filter({ hasText: t.deleteTitle }).getByRole("button", { name: t.deleteConfirm }).click();
      await expect(page.getByText(t.inUseTitle)).toBeVisible();
      await expect(page.getByRole("button", { name: t.deactivate })).toBeVisible();
    });
  });
}

// Nilai uang: Superadmin melihat kolom harga; PPIC & Production tidak (PRD 008).
test.describe("[id] role-based money visibility", () => {
  test("admin sees price columns, PPIC does not", async ({ page }) => {
    await loginAs(page, /Superadmin/);
    await page.goto("/master/parts");
    await expect(page.getByText("Harga jual").first()).toBeVisible();

    await loginAs(page, /PPIC/);
    await page.goto("/master/parts");
    await expect(page.getByRole("heading", { level: 1, name: "Part" })).toBeVisible();
    await expect(page.getByText("Harga jual")).toHaveCount(0);
  });
});
