/**
 * Backend palsu /settings/* — mengikuti kontrak features/settings/settings.api.ts.
 * Satu koleksi, satu baris per bagian. Penomoran memakai `formatDocNumber` yang sama
 * dengan pratinjau di UI.
 */
import { createCollection, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser } from "@ozwals/mock-server";
import { formatDocNumber, periodKey, type ResetPeriod } from "@ozwals/utils";
import { defaultCalendar, validateCalendar } from "./erp/calendar";
import type { WorkCalendar } from "@/features/settings/settings.api";

type Row = { id: string; value: unknown };

/** Prefiks default per jenis dokumen — untuk token `{PREFIX}`. */
const DOC_PREFIX: Record<string, string> = {
  quotation: "QT", priceRequest: "PRQ", salesOrder: "SO", purchaseRequest: "PR", purchaseOrder: "PO",
  deliveryNote: "SJ", salesReturn: "RTN", workOrder: "WO", batch: "BT", pickingSlip: "BPB", storageSlip: "BSB",
  stockTransfer: "TRF", stockOpname: "OPN", stockMovement: "MV", invoice: "INV", goodsReceipt: "GR",
  vendorBill: "AP", downPaymentInvoice: "DP", creditNote: "CN", reimbursement: "RB", dailyReport: "LHP", rejectReturn: "RRV",
};

/** Satu entri audit perubahan pengaturan (append-only). */
export type SettingsAuditRow = {
  id: string;
  at: string;
  userId: string;
  userName: string;
  section: string;
  /** Perubahan field: nama → { before, after }. */
  changes: { field: string; before: string; after: string }[];
};

const DOC_PATTERNS: Record<string, [string, ResetPeriod]> = {
  quotation: ["QT/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
  priceRequest: ["PRQ/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
  salesOrder: ["SO/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
  purchaseRequest: ["PR/{YYYY}/{MM}/{SEQ:4}", "month"],
  purchaseOrder: ["PO/{YYYY}/{MM}/{SEQ:4}", "month"],
  deliveryNote: ["SJ/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
  salesReturn: ["RTN/{BRANCH}/{YYYY}/{SEQ:4}", "year"],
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
  rejectReturn: ["RRV/{BRANCH}/{YYYY}/{MM}/{SEQ:4}", "month"],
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
    { id: "calendar", value: defaultCalendar() },
  ];
}

const settings = createCollection<Row>("settings", seed);
const SECTIONS = new Set(seed().map((r) => r.id));

/** Riwayat perubahan pengaturan — append-only (tidak ada endpoint edit/hapus). */
export const settingsAudit = createCollection<SettingsAuditRow>("settings-audit", () => [], { searchFields: ["userName", "section"], idPrefix: "setaudit" });

/** Ubah nilai apa pun jadi string pendek untuk ditampilkan di diff. */
const asText = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
};

/** Bandingkan dua nilai section (objek/array) → daftar field yang berubah. */
function diffValues(before: unknown, after: unknown, prefix = ""): { field: string; before: string; after: string }[] {
  const out: { field: string; before: string; after: string }[] = [];
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  // Array (mis. numbering, targets, overheadComponents) — bandingkan per elemen.
  if (Array.isArray(before) || Array.isArray(after)) {
    const a = Array.isArray(before) ? before : [];
    const b = Array.isArray(after) ? after : [];
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i += 1) {
      const key = (a[i] && (a[i] as { docType?: string; code?: string; userId?: string })) || (b[i] as { docType?: string; code?: string; userId?: string });
      const label = `${prefix}[${key?.docType ?? key?.code ?? key?.userId ?? i}]`;
      if (isObj(a[i]) || isObj(b[i])) out.push(...diffValues(a[i], b[i], label));
      else if (asText(a[i]) !== asText(b[i])) out.push({ field: label, before: asText(a[i]), after: asText(b[i]) });
    }
    return out;
  }
  if (isObj(before) || isObj(after)) {
    const a = isObj(before) ? before : {};
    const b = isObj(after) ? after : {};
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (isObj(a[k]) || isObj(b[k]) || Array.isArray(a[k]) || Array.isArray(b[k])) out.push(...diffValues(a[k], b[k], path));
      else if (asText(a[k]) !== asText(b[k])) out.push({ field: path, before: asText(a[k]), after: asText(b[k]) });
    }
    return out;
  }
  if (asText(before) !== asText(after)) out.push({ field: prefix || "value", before: asText(before), after: asText(after) });
  return out;
}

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
  const period = periodKey(rule.resetPeriod, date);
  // Deret terpisah per cabang: JKT/SBY/MDN masing-masing mulai dari 0001.
  const key = branch ? `${period}|${branch}` : period;
  const counters = (rule.counters ??= {});
  const seq = counters[key] ?? 1;
  counters[key] = seq + 1;
  rule.periodKey = period;
  rule.nextSeq = seq + 1;
  const number = formatDocNumber(rule.pattern, { seq, branch, date, prefix: DOC_PREFIX[docType] });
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

    /** Riwayat perubahan pengaturan (didaftarkan sebelum `/:section` agar tidak tertangkap pola itu). */
    http.get(`${url}/_audit`, ({ request }) => {
      const guard = requireAuth(request, "settings.config.manage");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const rows = settingsAudit
        .all()
        .filter((r) => !q.filter?.section || r.section === q.filter.section)
        .sort((a, b) => b.at.localeCompare(a.at));
      return ok(rows);
    }),

    http.get(`${url}/:section`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const id = String(params.section);
      const row = settings.find(id);
      if (row) return ok(row.value);
      // Demo lama menyimpan `settings` tanpa bagian baru (mis. `calendar`) — isi dengan default
      // sekali di sini supaya tab baru tidak tampil kosong sebelum pengguna menekan reset.
      const defaults = seed().find((r) => r.id === id);
      if (defaults) {
        settings.insert({ ...defaults });
        return ok(defaults.value);
      }
      return notFound(say(request)("Bagian pengaturan tidak ditemukan.", "Settings section not found."));
    }),

    http.put(`${url}/:section`, async ({ request, params }) => {
      const s = say(request);
      const id = String(params.section);
      if (!SECTIONS.has(id)) return notFound(s("Bagian pengaturan tidak ditemukan.", "Settings section not found."));
      // Superadmin boleh semua bagian; PPIC boleh `production` (overhead) dan `calendar` (jam kerja).
      const guard = requireAuth(request, "settings.config.manage");
      let actor = guard.user;
      if (guard.response) {
        const own =
          id === "production" ? "settings.overhead.manage" : id === "calendar" ? "ppic.calendar.manage" : null;
        if (!own) return guard.response;
        const ppic = requireAuth(request, own);
        if (ppic.response) return guard.response;
        actor = ppic.user;
      }
      const body = (await request.json()) as unknown;
      if (id === "calendar") {
        const errors = validateCalendar(body as WorkCalendar, s);
        if (Object.keys(errors).length) return invalid(errors);
      }
      if (id === "numbering") {
        const errors: Record<string, string[]> = {};
        (body as Array<{ docType: string; pattern: string }>).forEach((r, i) => {
          if (!r.pattern?.includes("{SEQ")) errors[`${i}.pattern`] = [s("Pola harus memuat {SEQ:n}.", "Pattern must contain {SEQ:n}.")];
        });
        if (Object.keys(errors).length) return invalid(errors);
      }
      if (id === "company" && !(body as { name?: string }).name?.trim()) return invalid({ name: [s("Nama perusahaan wajib diisi.", "Company name is required.")] });
      // Catat perubahan (siapa, kapan, nilai lama → baru) bila ada yang berubah.
      const before = settings.find(id)?.value;
      const changes = diffValues(before, body);
      const updated = settings.update(id, { value: body })!.value;
      if (changes.length) recordAudit(actor, id, changes);
      return ok(updated);
    }),
  ];
}

/** Tambahkan entri audit. Append-only; tidak ada endpoint edit/hapus. */
function recordAudit(user: DemoUser | undefined, section: string, changes: SettingsAuditRow["changes"]): void {
  settingsAudit.insert({
    at: new Date().toISOString(),
    userId: user?.id ?? "?",
    userName: user?.name ?? "?",
    section,
    changes,
  });
}
