/**
 * KONTRAK + CLIENT Pengaturan. Tiap bagian satu dokumen:
 *
 *   GET/PUT /settings/company      CompanyProfile        · kop surat
 *   GET/PUT /settings/numbering    NumberingRule[]       · pola per jenis dokumen
 *   POST    /settings/numbering/{docType}/next → { number }  · menerbitkan nomor berikutnya (dipakai modul lain)
 *   GET/PUT /settings/sales        SalesSettings         · batas diskon, target
 *   GET/PUT /settings/ppic         PpicSettings
 *   GET/PUT /settings/engineering  EngineeringSettings   · default % indirect cost
 *   GET/PUT /settings/accounting   AccountingSettings    · reminder jatuh tempo
 *
 *   GET boleh semua user yang masuk (modul lain membacanya); PUT butuh `settings.config.manage`.
 *   Persentase & uang = string desimal.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ResetPeriod } from "@ozwals/utils";
import { client } from "@/core/api";

export type CompanyProfile = {
  name: string;
  address: string;
  phone: string;
  email: string;
  npwp: string;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  /** Rekening bank per cabang (010). */
  banks?: { branchId: string; bankName: string; account: string; holder: string }[];
  /** data URL gambar kecil, atau kosong. */
  logoUrl: string;
};

export const DOC_TYPES = [
  "quotation", "priceRequest", "salesOrder", "purchaseRequest", "purchaseOrder", "deliveryNote", "salesReturn", "workOrder",
  "batch", "pickingSlip", "storageSlip", "stockTransfer", "stockOpname", "stockMovement", "invoice",
  "goodsReceipt", "vendorBill", "downPaymentInvoice", "creditNote", "reimbursement", "dailyReport", "rejectReturn",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type NumberingRule = { docType: DocType; pattern: string; resetPeriod: ResetPeriod; nextSeq: number; periodKey: string; counters?: Record<string, number> };

/** Prefiks default tiap jenis dokumen — dipakai token `{PREFIX}` di pola. */
export const DOC_PREFIX: Record<DocType, string> = {
  quotation: "QT", priceRequest: "PRQ", salesOrder: "SO", purchaseRequest: "PR", purchaseOrder: "PO",
  deliveryNote: "SJ", salesReturn: "RTN", workOrder: "WO", batch: "BT", pickingSlip: "BPB", storageSlip: "BSB",
  stockTransfer: "TRF", stockOpname: "OPN", stockMovement: "MV", invoice: "INV", goodsReceipt: "GR",
  vendorBill: "AP", downPaymentInvoice: "DP", creditNote: "CN", reimbursement: "RB", dailyReport: "LHP", rejectReturn: "RRV",
};

export type SalesSettings = {
  maxDiscountSalesPct: string;
  maxDiscountManagerPct: string;
  monthlyTargetTotal: string;
  /** Target per user sales. */
  targets: { userId: string; amount: string }[];
};

export type PpicSettings = {
  hoursPerShift: number;
  shiftsPerDay: number;
  workDaysPerMonth: number;
  defaultScrapPct: string;
  grossMethod: "multiply" | "yield";
  defaultSafetyStock: string;
  allowancePct: string;
};

export type EngineeringSettings = { overheadPct: string; adminPct: string; depreciationPct: string; safetyPct: string; maintenancePct: string };

export type AccountingSettings = {
  /** Hari relatif terhadap jatuh tempo; negatif = sebelum. */
  reminderDays: number[];
  defaultTermDays: number;
  /** Default % uang muka jalur Engineering. */
  dpPct?: string;
  /** Kategori reimbursement + batas nominal (0 = tanpa batas). */
  reimbursementCategories?: { code: string; name: string; limit: string }[];
};

export type PurchaseSettings = { priceVarianceWarnPct: string; vendorLinkDays: number };

export type ProductionSettings = {
  overheadComponents: { code: string; name: string; monthly: string; basis: "per_machine_hour" | "per_labor_hour" | "pct_direct" }[];
  basis: "per_machine_hour" | "per_labor_hour" | "pct_direct";
};

/** Kalender kerja pabrik — dasar kapasitas mesin PPIC. */
export type WorkCalendar = {
  shiftsPerDay: number;
  shiftHours: number;
  breakMinutesPerShift: number;
  /** Hari kerja: 0 = Minggu … 6 = Sabtu. */
  workDays: number[];
  /** Libur nasional / hari libur tambahan — tidak dihitung hari kerja. */
  holidays: { date: string; name: string }[];
  /** Hari masuk tambahan (mis. Sabtu/Minggu lembur) — dihitung hari kerja. */
  extraWorkDays: { date: string; name: string }[];
  /** Jam maintenance per mesin per bulan, `machineId → jam`. */
  machineMaintenance: Record<string, number>;
};

export type SettingsMap = {
  company: CompanyProfile;
  numbering: NumberingRule[];
  sales: SalesSettings;
  ppic: PpicSettings;
  engineering: EngineeringSettings;
  accounting: AccountingSettings;
  purchase: PurchaseSettings;
  production: ProductionSettings;
  calendar: WorkCalendar;
};
export type SettingsSection = keyof SettingsMap;

export const getSettings = <K extends SettingsSection>(section: K) => client.get<SettingsMap[K]>(`/settings/${section}`);
export const putSettings = <K extends SettingsSection>(section: K, body: SettingsMap[K]) => client.put<SettingsMap[K]>(`/settings/${section}`, body);
export const nextDocNumber = (docType: DocType) => client.post<{ number: string }>(`/settings/numbering/${docType}/next`, {});

// ── Riwayat perubahan (audit) ───────────────────────────────────────────────
export type SettingsChange = { field: string; before: string; after: string };
export type SettingsAuditEntry = { id: string; at: string; userId: string; userName: string; section: string; changes: SettingsChange[] };
export const getSettingsAudit = (section?: string) => client.get<SettingsAuditEntry[]>(`/settings/_audit${section ? `?section=${section}` : ""}`);
export const useSettingsAudit = (section?: string) =>
  useQuery({ queryKey: ["settings", "audit", section ?? ""], queryFn: () => getSettingsAudit(section), staleTime: 30_000 });

export const settingsKey = (section: SettingsSection) => ["settings", section] as const;

export function useSettings<K extends SettingsSection>(section: K) {
  return useQuery({ queryKey: settingsKey(section), queryFn: () => getSettings(section), staleTime: 60_000 });
}

export function useSaveSettings<K extends SettingsSection>(section: K) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SettingsMap[K]) => putSettings(section, body),
    onSuccess: (data) => {
      qc.setQueryData(settingsKey(section), data);
      // Segarkan riwayat perubahan (audit) setelah menyimpan.
      void qc.invalidateQueries({ queryKey: ["settings", "audit"] });
    },
  });
}
