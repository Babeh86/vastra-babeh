/**
 * Seed Accounting (010): invoice (AR) dari Surat Jalan diterima & SO, AP dari PO ditutup,
 * reimbursement dari karyawan (user master), plus Laporan Besar bulanan.
 * Semua merujuk customer/vendor/user/cabang master nyata.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { branches } from "../master/branches.mock";
import { customers } from "../master/partners.mock";
import { users } from "../master/users.mock";
import { deliveries, orders } from "../sales/state";
import { buildPurchaseSeed, type ErpPurchaseSeed } from "./purchase";
import type {
  AccountingSummary,
  Invoice,
  Payable,
  Reimbursement,
  ReportSummary,
} from "@/features/accounting/accounting.api";

export type ErpAccountingSeed = {
  invoices: Invoice[];
  payables: Payable[];
  reimbursements: Reimbursement[];
};

const money = (n: number) => String(Math.round(n));
const branchName = (id: string) => branches.find(id)?.name ?? id;
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const term = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

function agingOf(dueDate: string): Invoice["agingBucket"] {
  const diff = Math.floor((Date.now() - new Date(dueDate).getTime()) / 86_400_000);
  if (diff <= 0) return "current";
  if (diff <= 30) return "d1_30";
  if (diff <= 60) return "d31_60";
  if (diff <= 90) return "d61_90";
  return "d90";
}

export function buildAccountingSeed(
  purchase: ErpPurchaseSeed = buildPurchaseSeed(),
): ErpAccountingSeed {
  faker.seed(1001);
  const invoices: Invoice[] = [];
  const payables: Payable[] = [];

  // AR dari surat jalan yang diterima.
  const received = deliveries
    .all()
    .filter((d) => d.status === "received" || d.status === "returned");
  received.forEach((d, i) => {
    const so = orders.find(d.soId);
    const total = so?.totals.total ?? String(faker.number.int({ min: 20, max: 250 }) * 1_000_000);
    const paidPct = faker.helpers.arrayElement(["0", "0.3", "0.5", "1"]);
    const paid = money(Number(total) * Number(paidPct));
    const status: Invoice["status"] =
      Number(paidPct) === 1
        ? "paid"
        : Number(paidPct) > 0
          ? "partial"
          : i % 5 === 0
            ? "overdue"
            : i % 3 === 0
              ? "draft"
              : "sent";
    const due = term(-20 + i * 6);
    invoices.push({
      id: `inv-${i + 1}`,
      number: `INV/2026/10/${String(121 + i).padStart(4, "0")}`,
      customerName: customers.find(d.customerId)?.name ?? "Customer",
      soNumber: so?.number ?? d.soNumber,
      branchId: d.branchId,
      branchName: branchName(d.branchId),
      issueDate: d.pod?.receivedAt?.slice(0, 10) ?? day(-30 + i),
      dueDate: due,
      total,
      paid,
      outstanding: money(Number(total) - Number(paid)),
      agingBucket: status === "overdue" ? agingOf(due) : "current",
      status,
      kind: "regular",
    });
  });

  // Invoice DP jalur Engineering (dari SO engineering dikonfirmasi).
  orders
    .all()
    .filter((o) => o.kind === "engineering" && (o.status === "confirmed" || o.status === "in_ppic"))
    .slice(0, 4)
    .forEach((so, i) => {
      const total = money(Number(so.totals.total) * 0.3);
      invoices.push({
        id: `dp-${i + 1}`,
        number: `DP/2026/10/${String(7 + i).padStart(4, "0")}`,
        customerName: customers.find(so.customerId)?.name ?? "Customer",
        soNumber: so.number,
        branchId: so.branchId,
        branchName: branchName(so.branchId),
        issueDate: day(-15 + i),
        dueDate: term(15 + i * 5),
        total,
        paid: i === 0 ? total : "0",
        outstanding: i === 0 ? "0" : total,
        agingBucket: "current",
        status: i === 0 ? "paid" : "sent",
        kind: "down_payment",
      });
    });

  // AP dari GR yang sudah disetujui Purchasing (012): menunggu invoice, belum diakui.
  // Satu AP per GR "approved"; nominal = qty baik × harga PO.
  purchase.receipts
    .filter((gr) => gr.status === "approved")
    .forEach((gr, i) => {
      const po = purchase.orders.find((o) => o.id === gr.poId);
      const goodTotal = gr.lines.reduce(
        (n, l) => n + Number(l.received) * Number(po?.lines.find((x) => x.partCode === l.partCode)?.unitPrice ?? 0),
        0,
      );
      payables.push({
        id: `ap-gr-${i + 1}`,
        number: `AP/2026/10/${String(61 + i).padStart(4, "0")}`,
        vendorName: gr.vendorName,
        poNumber: gr.poNumber,
        grNumber: gr.number,
        branchId: gr.destinationBranchId,
        paymentTermDays: po?.paymentTermDays ?? 30,
        total: money(goodTotal),
        paid: "0",
        outstanding: money(goodTotal),
        status: "awaiting_invoice",
      });
    });

  // AP lama dari PO yang ditutup / diterima sebagian (sudah diakui).
  purchase.orders
    .filter((po) => po.status === "closed")
    .forEach((po, i) => {
      payables.push({
        id: `ap-${i + 1}`,
        number: `AP/2026/09/${String(40 + i).padStart(4, "0")}`,
        vendorName: po.vendorName,
        poNumber: po.number,
        dueDate: term(-5 + i),
        invoiceNumber: `INV-VND-${String(900 + i)}`,
        invoiceDate: term(-35 + i).slice(0, 10),
        total: po.total,
        paid: po.total,
        outstanding: "0",
        status: "paid",
      });
    });

  const reimbursements: Reimbursement[] = [];
  return { invoices, payables, reimbursements: reimbursements.concat(buildReimbursements()) };
}

function buildReimbursements(): Reimbursement[] {
  const claimers = users.all().filter((u) => u.status === "aktif");
  const cats = ["Transport", "Makan", "Parkir & tol", "ATK", "Lain-lain"];
  const statuses: Reimbursement["status"][] = ["submitted", "approved", "paid", "rejected"];
  return Array.from({ length: 8 }, (_, i) => {
    const u = claimers[(i + 2) % claimers.length]!;
    return {
      id: `rb-${i + 1}`,
      number: `RB/2026/10/${String(31 + i).padStart(4, "0")}`,
      employeeName: u.name,
      category: cats[i % cats.length]!,
      amount: money(faker.number.int({ min: 50, max: 1200 }) * 1000),
      submittedAt: new Date(Date.now() - (i + 1) * 86_400_000).toISOString(),
      status: statuses[i % statuses.length]!,
    };
  });
}

export function buildAccountingSummary(
  invoices: Invoice[],
  payables: Payable[],
): AccountingSummary {
  // Draft = persiapan AR (barang belum diterima customer) — belum dihitung sebagai piutang.
  const recognized = invoices.filter((i) => i.status !== "draft");
  return {
    arTotal: money(recognized.reduce((n, i) => n + Number(i.outstanding), 0)),
    // AP yang belum diakui (awaiting_invoice, 012) tidak masuk hutang maupun jatuh tempo.
    apTotal: money(payables.filter((p) => p.status !== "awaiting_invoice").reduce((n, p) => n + Number(p.outstanding), 0)),
    overdueAr: recognized.filter((i) => i.status === "overdue").length,
    overdueAp: payables.filter((p) => p.status === "overdue").length,
    paidThisMonthAr: money(recognized.reduce((n, i) => n + Number(i.paid), 0)),
    paidThisMonthAp: money(payables.filter((p) => p.status !== "awaiting_invoice").reduce((n, p) => n + Number(p.paid), 0)),
  };
}

export function buildReport(
  invoices: Invoice[],
  payables: Payable[],
  reimbursements: Reimbursement[],
): ReportSummary {
  const sum = (arr: { total: string }[]) => money(arr.reduce((n, x) => n + Number(x.total), 0));
  // Draft invoice belum diakui sebagai penjualan/AR sampai customer menerima barang.
  const recognized = invoices.filter((i) => i.status !== "draft");
  const sales = sum(recognized);
  const cogs = money(Number(sales) * 0.68);
  const paidIn = money(recognized.reduce((n, i) => n + Number(i.paid), 0));
  const paidOut = money(payables.reduce((n, p) => n + Number(p.paid), 0));
  const reimb = money(
    reimbursements.filter((r) => r.status === "paid").reduce((n, r) => n + Number(r.amount), 0),
  );
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const m = new Date();
    m.setDate(1);
    m.setMonth(m.getMonth() - (11 - i));
    const label = m.toISOString().slice(0, 7);
    const base = 380_000_000 + i * 18_000_000;
    return {
      month: label,
      cashIn: money(base * 1.18),
      cashOut: money(base * 0.72),
      sales: money(base),
      profit: money(base * 0.3),
    };
  });
  return {
    cashIn: paidIn,
    cashOut: money(Number(paidOut) + Number(reimb)),
    sales,
    cogs,
    grossProfit: money(Number(sales) - Number(cogs)),
    profit: money(Number(sales) - Number(cogs) - Number(reimb)),
    monthly,
  };
}
