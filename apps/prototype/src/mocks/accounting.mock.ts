/**
 * Backend palsu /accounting/* — AR (invoice), AP (tagihan vendor), reimbursement, Laporan Besar.
 * Kontrak di features/accounting/accounting.api.ts. Data dari koleksi ERP (invoice ← surat jalan
 * diterima, AP ← PO ditutup, reimbursement ← karyawan). AR per cabang; AP milik pusat.
 */
import { conflict, http, invalid, notFound, ok, readListQuery, requireAuth, say } from "@ozwals/mock-server";
import { pageOf } from "./inventory/inventory.mock";
import { goodsReceipts, invoices, payables, reimbursements } from "./erp/state";
import { buildAccountingSummary, buildReport } from "./erp/accounting";

export function accountingHandlers(base: string) {
  const url = `${base}/accounting`;
  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = requireAuth(request, "accounting.invoice.read");
      if (g.response) return g.response;
      return ok(buildAccountingSummary(invoices.all(), payables.all()));
    }),

    http.get(`${url}/invoices`, ({ request }) => {
      const g = requireAuth(request, "accounting.invoice.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = invoices
        .all()
        .filter((i) => !q.filter?.status || i.status === q.filter.status)
        .filter((i) => !q.filter?.kind || i.kind === q.filter.kind)
        .filter(
          (i) =>
            !q.search ||
            i.number.toLowerCase().includes(q.search) ||
            i.customerName.toLowerCase().includes(q.search) ||
            i.soNumber.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "issueDate:desc" },
        { number: (i) => i.number, dueDate: (i) => i.dueDate, issueDate: (i) => i.issueDate },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/payables`, ({ request }) => {
      const g = requireAuth(request, "accounting.payable.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = payables
        .all()
        .filter((p) => !q.filter?.status || p.status === q.filter.status)
        .filter(
          (p) =>
            !q.search ||
            p.number.toLowerCase().includes(q.search) ||
            p.vendorName.toLowerCase().includes(q.search) ||
            p.poNumber.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "dueDate:asc" },
        // Tagihan menunggu invoice belum punya jatuh tempo; urut paling akhir.
        { number: (p) => p.number, dueDate: (p) => p.dueDate ?? "9999-12-31" },
      );
      return ok(page, { pagination });
    }),

    http.get(`${url}/payables/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "accounting.payable.read");
      if (g.response) return g.response;
      const ap = payables.find(String(params.id));
      return ap ? ok(ap) : notFound(s("Tagihan vendor tidak ditemukan.", "Payable not found."));
    }),

    /**
     * Catat invoice supplier (012): nomor & tanggal wajib, tanggal tidak boleh sebelum tanggal GR.
     * Jatuh tempo = tanggal invoice + termin PO. AP menjadi posted (diakui).
     */
    http.post(`${url}/payables/:id/post`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "accounting.payable.write");
      if (g.response) return g.response;
      const ap = payables.find(String(params.id));
      if (!ap) return notFound(s("Tagihan vendor tidak ditemukan.", "Payable not found."));
      if (ap.status !== "awaiting_invoice") return conflict("invalid_status", s("Hanya tagihan menunggu invoice yang bisa dicatat.", "Only awaiting-invoice payables can be posted."));
      const body = (await request.json()) as { invoiceNumber?: string; invoiceDate?: string };
      const errors: Record<string, string[]> = {};
      const number = body.invoiceNumber?.trim() ?? "";
      const date = body.invoiceDate ?? "";
      if (!number) errors.invoiceNumber = [s("Nomor invoice wajib.", "Invoice number is required.")];
      if (!date || Number.isNaN(Date.parse(date))) errors.invoiceDate = [s("Tanggal invoice wajib.", "Invoice date is required.")];
      const gr = ap.grNumber ? goodsReceipts.all().find((x) => x.number === ap.grNumber) : undefined;
      if (!errors.invoiceDate && gr && date < gr.receivedAt) errors.invoiceDate = [s("Tanggal invoice tidak boleh sebelum tanggal terima.", "Invoice date cannot be before the receipt date.")];
      if (Object.keys(errors).length) return invalid(errors);
      const term = ap.paymentTermDays ?? 30;
      const dueDate = new Date(new Date(date).getTime() + term * 86_400_000).toISOString().slice(0, 10);
      const next = { ...ap, status: "posted" as const, invoiceNumber: number, invoiceDate: date, dueDate };
      payables.update(ap.id, next);
      return ok(next);
    }),

    http.get(`${url}/reimbursements`, ({ request }) => {
      const g = requireAuth(request, "accounting.reimbursement.read");
      if (g.response) return g.response;
      const q = readListQuery(request);
      const rows = reimbursements
        .all()
        .filter((r) => !q.filter?.status || r.status === q.filter.status)
        .filter(
          (r) =>
            !q.search ||
            r.number.toLowerCase().includes(q.search) ||
            r.employeeName.toLowerCase().includes(q.search) ||
            r.category.toLowerCase().includes(q.search),
        );
      const { rows: page, pagination } = pageOf(
        rows,
        { ...q, sort: q.sort ?? "submittedAt:desc" },
        { number: (r) => r.number, submittedAt: (r) => r.submittedAt },
      );
      return ok(page, { pagination });
    }),

    http.post(`${url}/reimbursements/:id/:action`, ({ request, params }) => {
      const s = say(request);
      const action = String(params.action);
      const permission =
        action === "pay" ? "accounting.reimbursement.write" : "reimbursement.claim.write";
      const g = requireAuth(request, permission);
      if (g.response) return g.response;
      const r = reimbursements.find(String(params.id));
      if (!r) return notFound(s("Reimbursement tidak ditemukan.", "Reimbursement not found."));
      const map: Record<string, "approved" | "rejected" | "paid"> = {
        approve: "approved",
        reject: "rejected",
        pay: "paid",
      };
      const status = map[action];
      if (!status) return notFound(s("Aksi tidak dikenal.", "Unknown action."));
      const next = { ...r, status };
      reimbursements.update(r.id, next);
      return ok(next);
    }),

    http.get(`${url}/report`, ({ request }) => {
      const g = requireAuth(request, "accounting.report.read");
      if (g.response) return g.response;
      return ok(buildReport(invoices.all(), payables.all(), reimbursements.all()));
    }),
  ];
}
