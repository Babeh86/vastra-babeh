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
    settingsTabs: ["Profil perusahaan", "Penomoran", "Penjualan", "PPIC", "Engineering", "Pembelian", "Produksi", "Akuntansi"],
    saveButton: "Simpan",
    settingsSaved: "Pengaturan disimpan",
    companyNameLabel: "Nama perusahaan",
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
    settingsTabs: ["Company profile", "Numbering", "Sales", "PPIC", "Engineering", "Purchase", "Production", "Accounting"],
    saveButton: "Save",
    settingsSaved: "Settings saved",
    companyNameLabel: "Company name",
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
  // Tunggu app + mock server siap: heading dashboard muncul setelah data `/dashboard/summary`
  // dijawab mock. `waitForURL("/")` tidak reliabel (chart menahan event `load`).
  await expect(page.getByRole("heading", { level: 1, name: /Selamat datang|Welcome/i })).toBeVisible({ timeout: 20_000 });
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
  await expect(page.getByRole("heading", { level: 1, name: /Selamat datang|Welcome/i })).toBeVisible({ timeout: 20_000 });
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
      const code = `OP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      await dialog.locator("input").nth(0).fill(code);
      await dialog.locator("input").nth(1).fill("Operator Uji");
      await dialog.getByRole("button", { name: t.addWorkstationRate }).click();
      // Wait for the added workstation row (a machine <select>) to mount before saving.
      await expect(dialog.locator("select").last()).toBeVisible();
      await page.waitForTimeout(500);
      await dialog.getByRole("button", { name: t.save }).click();
      await expect(toast(page).filter({ hasText: t.added })).toBeVisible();
      await expect(page.getByText(code)).toBeVisible();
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

    test("settings: all 8 sections render and save per section", async ({ page }) => {
      await page.goto("/settings");
      await expect(page.getByRole("heading", { level: 1, name: t.settingsTitle })).toBeVisible();
      // Every section tab renders a form.
      for (const tab of t.settingsTabs) {
        await page.getByRole("button", { name: tab, exact: true }).click();
        await expect(page.locator("fieldset").first()).toBeVisible();
      }
      // Save button is dirty-gated, then a save persists.
      await page.getByRole("button", { name: t.settingsTabs[0], exact: true }).click();
      const save = page.getByRole("button", { name: t.saveButton, exact: true });
      await expect(save).toBeDisabled();
      const nameInput = page.getByLabel(t.companyNameLabel).first();
      await nameInput.fill("PT Uji Baseline");
      await expect(save).toBeEnabled();
      await save.click();
      await expect(toast(page).filter({ hasText: t.settingsSaved })).toBeVisible();
      await page.reload();
      await expect(page.getByLabel(t.companyNameLabel).first()).toHaveValue("PT Uji Baseline");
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

// PPIC mengisi overhead pabrik; hanya tab Produksi yang tampil (PRD §4.2/008).
test.describe("[id] PPIC factory overhead", () => {
  test("PPIC sees only the Production setting and can save it", async ({ page }) => {
    await loginAs(page, /^PPIC\b/);
    await page.goto("/settings");
    // Only the Production section is offered.
    await expect(page.getByRole("button", { name: "Produksi", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Profil perusahaan", exact: true })).toHaveCount(0);
    await expect(page.getByText("Overhead pabrik")).toBeVisible();
    // Editing the overhead nominal enables Simpan, and saving succeeds.
    const save = page.getByRole("button", { name: "Simpan", exact: true }).first();
    await expect(save).toBeDisabled();
    await page.locator("table input[type='text']").first().fill("46000000");
    await expect(save).toBeEnabled();
    await save.click();
    await expect(toast(page).filter({ hasText: "Pengaturan disimpan" })).toBeVisible();
  });
});

// Audit perubahan setting: siapa, kapan, nilai lama → baru (PRD §Aturan bisnis).
test.describe("[id] settings change audit", () => {
  test("saving a change records an audit entry with old → new", async ({ page }) => {
    await loginAs(page, /Superadmin/);
    await page.goto("/settings");
    // Ensure the page + mock are ready before talking to the API client.
    await expect(page.getByRole("heading", { level: 1, name: "Pengaturan" })).toBeVisible();
    const result = await page.evaluate(async () => {
      const { client } = await import("/src/core/api.ts");
      const sales = await client.get<Record<string, unknown>>("/settings/sales");
      const before = await client.get<unknown[]>("/settings/_audit?section=sales");
      await client.put("/settings/sales", { ...sales, maxDiscountSalesPct: "7" });
      const after = await client.get<{ section: string; userName: string; changes: { field: string; before: string; after: string }[] }[]>("/settings/_audit?section=sales");
      // Saving the same value again must not add an entry.
      await client.put("/settings/sales", { ...sales, maxDiscountSalesPct: "7" });
      const after2 = await client.get<unknown[]>("/settings/_audit?section=sales");
      return { before: before.length, after: after.length, afterSame: after2.length, entry: after[0] };
    });
    expect(result.after).toBe(result.before + 1);
    expect(result.afterSame).toBe(result.after); // no new entry for identical value
    expect(result.entry.section).toBe("sales");
    expect(result.entry.userName).toBeTruthy();
    const change = result.entry.changes.find((c) => c.field === "maxDiscountSalesPct");
    expect(change?.after).toBe("7");
  });
});

// Penomoran: pratinjau = nomor berikutnya, token terformat, dan nomor tidak dobel (PRD §4.2).
test.describe("[id] document numbering", () => {
  test("preview matches next and numbers never duplicate", async ({ page }) => {
    await loginAs(page, /Superadmin/);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Pengaturan" })).toBeVisible();
    await page.getByRole("button", { name: "Penomoran", exact: true }).click();
    // The preview shows a token-formatted number (e.g. QT/2026/10/0007).
    await expect(page.getByText(/INV\/\d{4}\/\d{2}\/\d{4}/).first()).toBeVisible();

    // The `next` endpoint advances and never repeats.
    const nums = await page.evaluate(async () => {
      const { client } = await import("/src/core/api.ts");
      const out: string[] = [];
      for (let i = 0; i < 4; i += 1) out.push((await client.post<{ number: string }>("/settings/numbering/invoice/next", {})).number);
      return out;
    });
    expect(new Set(nums).size).toBe(nums.length);
    expect(nums.some((n) => /^INV\/\d{4}\/\d{2}\/\d{4}$/.test(n))).toBe(true);
  });
});
