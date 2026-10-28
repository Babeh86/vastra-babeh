/**
 * KONTRAK + CLIENT Accounting (010).
 *
 *   GET  /accounting/summary                 → { ar, ap, overdueAr, overdueAp, cashIn, cashOut }
 *   GET  /accounting/invoices?status=&q=     → Invoice[]  (AR)
 *   GET  /accounting/payables?status=&q=     → Payable[]  (AP)
 *   GET  /accounting/reimbursements?status=&q= → Reimbursement[]
 *   POST /accounting/reimbursements/{id}/approve | reject | pay
 *   GET  /accounting/report?period=&branchId= → ReportSummary
 *
 * AR milik cabang; Accounting pusat mengendalikan AR semua cabang + seluruh AP.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client, getPage } from "@/core/api";
import type { ListQuery } from "@ozwals/types";

export const INVOICE_STATUSES = ["draft", "sent", "partial", "paid", "overdue", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
/** awaiting_invoice = draft AP dari GR yang disetujui (012); belum diakui sampai invoice dicatat. */
export type PayableStatus = "awaiting_invoice" | "draft" | "posted" | "partial" | "paid" | "overdue" | "void";
export type ReimbursementStatus = "submitted" | "approved" | "paid" | "rejected";

export type Invoice = {
  id: string;
  number: string;
  customerName: string;
  soNumber: string;
  branchId: string;
  branchName: string;
  issueDate: string;
  dueDate: string;
  total: string;
  paid: string;
  outstanding: string;
  agingBucket: "current" | "d1_30" | "d31_60" | "d61_90" | "d90";
  status: InvoiceStatus;
  kind: "regular" | "down_payment";
};

export type Payable = {
  id: string;
  number: string;
  vendorName: string;
  poNumber: string;
  grNumber?: string;
  branchId?: string;
  paymentTermDays?: number;
  invoiceNumber?: string;
  /** YYYY-MM-DD; diisi saat invoice dicatat. */
  invoiceDate?: string;
  /** Kosong selama awaiting_invoice; = invoiceDate + paymentTermDays saat posted. */
  dueDate?: string;
  total: string;
  paid: string;
  outstanding: string;
  status: PayableStatus;
};

export const getPayable = (id: string) => client.get<Payable>(`/accounting/payables/${id}`);
export const usePayable = (id: string | undefined) =>
  useQuery({
    queryKey: ["accounting", "payables", "detail", id],
    queryFn: () => getPayable(id!),
    enabled: !!id,
  });

/** Catat invoice supplier (012): nomor & tanggal wajib; AP menjadi posted (diakui). */
export type PostPayableBody = { invoiceNumber: string; invoiceDate: string };
export const postPayable = (id: string, body: PostPayableBody) => client.post<Payable>(`/accounting/payables/${id}/post`, body);
export function usePostPayable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PostPayableBody }) => postPayable(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["accounting"] }),
  });
}

export type Reimbursement = {
  id: string;
  number: string;
  employeeName: string;
  category: string;
  amount: string;
  submittedAt: string;
  note?: string;
  status: ReimbursementStatus;
};

export type AccountingSummary = {
  arTotal: string;
  apTotal: string;
  overdueAr: number;
  overdueAp: number;
  paidThisMonthAr: string;
  paidThisMonthAp: string;
};

export type ReportSummary = {
  cashIn: string;
  cashOut: string;
  sales: string;
  cogs: string;
  grossProfit: string;
  profit: string;
  monthly: { month: string; cashIn: string; cashOut: string; sales: string; profit: string }[];
};

export const getAccountingSummary = () => client.get<AccountingSummary>("/accounting/summary");
export const useAccountingSummary = () =>
  useQuery({ queryKey: ["accounting", "summary"], queryFn: getAccountingSummary });

export async function listInvoices(query: ListQuery & { q?: string } = {}) {
  return getPage<Invoice, Invoice>("/accounting/invoices", query, (r) => r);
}
export const useInvoices = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["accounting", "invoices", query],
    queryFn: () => listInvoices(query),
    placeholderData: keepPreviousData,
  });

export async function listPayables(query: ListQuery & { q?: string } = {}) {
  return getPage<Payable, Payable>("/accounting/payables", query, (r) => r);
}
export const usePayables = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["accounting", "payables", query],
    queryFn: () => listPayables(query),
    placeholderData: keepPreviousData,
  });

export async function listReimbursements(query: ListQuery & { q?: string } = {}) {
  return getPage<Reimbursement, Reimbursement>("/accounting/reimbursements", query, (r) => r);
}
export const useReimbursements = (query: ListQuery & { q?: string } = {}) =>
  useQuery({
    queryKey: ["accounting", "reimbursements", query],
    queryFn: () => listReimbursements(query),
    placeholderData: keepPreviousData,
  });

export const reimbursementAction = (id: string, action: "approve" | "reject" | "pay") =>
  client.post<Reimbursement>(`/accounting/reimbursements/${id}/${action}`, {});
export function useReimbursementAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" | "pay" }) =>
      reimbursementAction(id, action),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["accounting"] }),
  });
}

export const getReport = (period = "ytd", branchId = "") =>
  client.get<ReportSummary>(`/accounting/report?period=${period}&branchId=${branchId}`);
export const useReport = (period = "ytd", branchId = "") =>
  useQuery({
    queryKey: ["accounting", "report", period, branchId],
    queryFn: () => getReport(period, branchId),
  });
