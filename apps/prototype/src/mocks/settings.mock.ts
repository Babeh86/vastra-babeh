/**
 * Backend palsu /settings/* — mengikuti kontrak features/settings/settings.api.ts.
 * Satu koleksi, satu baris per bagian. Penomoran memakai `formatDocNumber` yang sama
 * dengan pratinjau di UI.
 */
import { createCollection, http, invalid, notFound, ok, requireAuth, say } from "@ozwals/mock-server";
import { formatDocNumber, periodKey, type ResetPeriod } from "@ozwals/utils";

type Row = { id: string; value: unknown };

const DOC_PATTERNS: Record<string, [string, ResetPeriod]> = {
  quotation: ["QT/{YYYY}/{MM}/{SEQ:4}", "month"],
  priceRequest: ["PRQ/{YYYY}/{MM}/{SEQ:4}", "month"],
  salesOrder: ["SO/{YYYY}/{MM}/{SEQ:4}", "month"],
  purchaseRequest: ["PR/{YYYY}/{MM}/{SEQ:4}", "month"],
  purchaseOrder: ["PO/{YYYY}/{MM}/{SEQ:4}", "month"],
  deliveryNote: ["SJ/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
  salesReturn: ["RTN/{YYYY}/{SEQ:4}", "year"],
  workOrder: ["WO-{YY}{MM}-{SEQ:3}", "month"],
  batch: ["BT-{YY}{MM}{SEQ:4}", "month"],
  pickingSlip: ["BPB/{YYYY}/{MM}/{SEQ:4}", "month"],
  storageSlip: ["BSB/{YYYY}/{MM}/{SEQ:4}", "month"],
  stockTransfer: ["TRF/{BRANCH}/{YYYY}/{SEQ:4}", "year"],
  stockOpname: ["OPN/{BRANCH}/{YYYY}/{SEQ:3}", "year"],
  stockMovement: ["MV/{BRANCH}/{YY}{MM}/{SEQ:4}", "month"],
  invoice: ["INV/{YYYY}/{MM}/{SEQ:4}", "month"],
  goodsReceipt: ["GR/{YYYY}/{MM}/{SEQ:4}", "month"],
  vendorBill: ["AP/{YYYY}/{MM}/{SEQ:4}", "month"],
  downPaymentInvoice: ["DP/{YYYY}/{MM}/{SEQ:4}", "month"],
  creditNote: ["CN/{YYYY}/{MM}/{SEQ:4}", "month"],
  reimbursement: ["RB/{YYYY}/{MM}/{SEQ:4}", "month"],
  dailyReport: ["LHP/{YYYY}/{MM}/{SEQ:3}", "month"],
};

function seed(): Row[] {
  return [
    {
      id: "company",
      value: {
        name: "PT Ozwals Conveyor Indonesia", address: "Jl. Raya Bekasi KM 21, Cakung, Jakarta Timur 13910", phone: "021-4600-1234",
        email: "sales@ozwals.co.id", npwp: "01.234.567.8-045.000", bankName: "Bank Mandiri", bankAccount: "123-00-4567890-1", bankHolder: "PT Ozwals Conveyor Indonesia", logoUrl: "",
        banks: [
          { branchId: "br-jkt", bankName: "Bank Mandiri", account: "123-00-4567890-1", holder: "PT Ozwals Conveyor Indonesia" },
          { branchId: "br-sby", bankName: "Bank BCA", account: "456-789-0123", holder: "PT Ozwals Conveyor Indonesia" },
          { branchId: "br-mdn", bankName: "Bank BNI", account: "098-765-4321", holder: "PT Ozwals Conveyor Indonesia" },
        ],
      },
    },
    { id: "numbering", value: Object.entries(DOC_PATTERNS).map(([docType, [pattern, resetPeriod]]) => ({ docType, pattern, resetPeriod, nextSeq: 1, periodKey: periodKey(resetPeriod) })) },
    { id: "sales", value: { maxDiscountSalesPct: "5", maxDiscountManagerPct: "15", monthlyTargetTotal: "2500000000", targets: [{ userId: "u-sales", amount: "1000000000" }, { userId: "u-sales2", amount: "800000000" }, { userId: "u-sales3", amount: "700000000" }] } },
    { id: "ppic", value: { hoursPerShift: 7, shiftsPerDay: 1, workDaysPerMonth: 22, defaultScrapPct: "5", grossMethod: "yield", defaultSafetyStock: "10", allowancePct: "15" } },
    { id: "engineering", value: { overheadPct: "12", adminPct: "5", depreciationPct: "2", safetyPct: "2", maintenancePct: "3" } },
    { id: "accounting", value: { reminderDays: [-7, -3, 0, 3, 7], defaultTermDays: 30, dpPct: "30", reimbursementCategories: [
      { code: "transport", name: "Transport", limit: "500000" },
      { code: "meal", name: "Makan", limit: "300000" },
      { code: "parking", name: "Parkir & tol", limit: "200000" },
      { code: "atk", name: "ATK", limit: "250000" },
      { code: "other", name: "Lain-lain", limit: "0" },
    ] } },
    { id: "purchase", value: { priceVarianceWarnPct: "5", vendorLinkDays: 7 } },
    { id: "production", value: { overheadComponents: [
      { code: "rent", name: "Sewa pabrik", monthly: "45000000", basis: "per_machine_hour" },
      { code: "utilities", name: "Listrik & air umum", monthly: "28000000", basis: "per_machine_hour" },
      { code: "supervision", name: "Supervisi produksi", monthly: "22000000", basis: "per_labor_hour" },
      { code: "qc", name: "QC", monthly: "12000000", basis: "per_labor_hour" },
      { code: "maintenance", name: "Perawatan umum", monthly: "9000000", basis: "per_machine_hour" },
      { code: "cleaning", name: "Kebersihan & K3", monthly: "5000000", basis: "per_labor_hour" },
      { code: "insurance", name: "Asuransi", monthly: "4000000", basis: "per_machine_hour" },
      { code: "building", name: "Penyusutan bangunan", monthly: "6500000", basis: "per_machine_hour" },
    ], basis: "per_machine_hour" } },
  ];
}

const settings = createCollection<Row>("settings", seed);
const SECTIONS = new Set(seed().map((r) => r.id));

/** Nilai satu bagian pengaturan untuk mock modul lain (batas diskon, termin, …). */
export function getSetting<T>(section: string): T {
  return settings.find(section)?.value as T;
}

type Rule = { docType: string; pattern: string; resetPeriod: ResetPeriod; nextSeq: number; periodKey: string; counters?: Record<string, number> };

/**
 * Menerbitkan nomor dokumen berikutnya — dipakai handler `next` dan mock modul lain
 * (gudang, penjualan, …). Urutan disimpan **per periode** (`counters`), jadi seed boleh
 * menerbitkan nomor tanggal lampau dalam urutan apa pun tanpa menghasilkan nomor ganda.
 * `nextSeq`/`periodKey` mencerminkan periode terbaru (untuk pratinjau di Settings).
 */
export function issueNumber(docType: string, branch = "", date = new Date()): string | null {
  const rules = (settings.find("numbering")?.value ?? []) as Rule[];
  let rule = rules.find((r) => r.docType === docType);
  if (!rule && DOC_PATTERNS[docType]) {
    // Pola baru yang belum ada di data tersimpan (demo lama) — tambahkan dengan default.
    const [pattern, resetPeriod] = DOC_PATTERNS[docType]!;
    rule = { docType, pattern, resetPeriod, nextSeq: 1, periodKey: periodKey(resetPeriod, date) };
    rules.push(rule);
  }
  if (!rule) return null;
  const key = periodKey(rule.resetPeriod, date);
  const counters = (rule.counters ??= {});
  const seq = counters[key] ?? (key === rule.periodKey ? rule.nextSeq : 1);
  counters[key] = seq + 1;
  if (key >= rule.periodKey) {
    rule.periodKey = key;
    rule.nextSeq = counters[key]!;
  }
  const number = formatDocNumber(rule.pattern, { seq, branch, date });
  settings.update("numbering", { value: rules });
  return number;
}

export function settingsHandlers(base: string) {
  const url = `${base}/settings`;
  return [
    http.post(`${url}/numbering/:docType/next`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const number = issueNumber(String(params.docType), new URL(request.url).searchParams.get("branch") ?? "");
      return number ? ok({ number }) : notFound(s("Jenis dokumen tidak dikenal.", "Unknown document type."));
    }),

    http.get(`${url}/:section`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const row = settings.find(String(params.section));
      return row ? ok(row.value) : notFound(say(request)("Bagian pengaturan tidak ditemukan.", "Settings section not found."));
    }),

    http.put(`${url}/:section`, async ({ request, params }) => {
      const s = say(request);
      const id = String(params.section);
      if (!SECTIONS.has(id)) return notFound(s("Bagian pengaturan tidak ditemukan.", "Settings section not found."));
      // Superadmin boleh semua bagian; PPIC hanya boleh menyimpan `production` (overhead pabrik).
      const guard = requireAuth(request, "settings.config.manage");
      if (guard.response) {
        if (id !== "production") return guard.response;
        const ppic = requireAuth(request, "settings.overhead.manage");
        if (ppic.response) return guard.response;
      }
      const body = (await request.json()) as unknown;
      if (id === "numbering") {
        const errors: Record<string, string[]> = {};
        (body as Array<{ docType: string; pattern: string }>).forEach((r, i) => {
          if (!r.pattern?.includes("{SEQ")) errors[`${i}.pattern`] = [s("Pola harus memuat {SEQ:n}.", "Pattern must contain {SEQ:n}.")];
        });
        if (Object.keys(errors).length) return invalid(errors);
      }
      if (id === "company" && !(body as { name?: string }).name?.trim()) return invalid({ name: [s("Nama perusahaan wajib diisi.", "Company name is required.")] });
      return ok(settings.update(id, { value: body })!.value);
    }),
  ];
}
