/**
 * Terminal penawaran vendor (009): putaran penawaran + penawaran yang masuk lewat link publik.
 *
 * Satu `QuoteRound` = satu kesempatan vendor mengirim penawaran. Putaran 0 = penawaran awal,
 * putaran 1.. = negosiasi (link baru, link lama ditutup). `QuoteSubmission` menyimpan PDF yang
 * diunggah vendor beserta angka hasil "pembacaan PDF" (simulasi: diisi vendor, dikoreksi Purchasing).
 */
import type { PurchaseOrder, PurchaseRequest, VendorQuote } from "@/features/purchase/purchase.api";

export type QuoteRound = {
  id: string;
  requestId: string;
  /** 0 = penawaran awal, 1.. = negosiasi. */
  round: number;
  token: string;
  status: "open" | "closed";
  expiresAt: string;
  createdAt: string;
  createdBy: string;
  closedAt?: string;
  closedBy?: string;
};

export type QuoteSubmissionItem = {
  partCode: string;
  partName: string;
  uom: string;
  qty: string;
  unitPrice: string;
};

export type QuoteSubmission = {
  id: string;
  requestId: string;
  roundId: string;
  round: number;
  vendorId?: string;
  vendorName: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  /** Total penawaran (string desimal). */
  total: string;
  leadTimeDays: number;
  paymentTermDays: number;
  items: QuoteSubmissionItem[];
  submittedAt: string;
  /** Purchasing pernah mengoreksi angka hasil baca PDF. */
  corrected?: boolean;
  correctedAt?: string;
  correctedBy?: string;
  /** Vendor mengoreksi hasil baca sebelum mengirim. */
  vendorCorrected?: boolean;
  /** PDF asli vendor (data URL) — agar Purchasing bisa membukanya. */
  fileDataUrl?: string;
  /** Kepercayaan hasil baca otomatis 0–1. */
  confidence?: number;
  /** Catatan hasil baca yang perlu diperiksa. */
  notes?: string[];
};

export type QuoteConclusion = {
  id: string;
  requestId: string;
  text: string;
  updatedAt: string;
  updatedBy: string;
};

export type QuoteSeed = {
  rounds: QuoteRound[];
  submissions: QuoteSubmission[];
  conclusions: QuoteConclusion[];
};

const iso = (date: Date) => date.toISOString();

const money = (n: number) => String(Math.round(n));

/** Penawaran per baris dari satu `VendorQuote` (harga vendor dipakai untuk semua baris). */
function itemsOf(request: PurchaseRequest, quote: VendorQuote, factor = 1): QuoteSubmissionItem[] {
  return request.lines.map((l) => {
    const unit = money(Number(quote.unitPrice) * factor);
    return { partCode: l.partCode, partName: l.partName, uom: l.uom, qty: l.qty, unitPrice: unit };
  });
}

/** PDF contoh (teks minimal yang valid) sebagai data URL agar bisa dibuka & diunduh. */
function samplePdf(label: string): string {
  const body = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n% ${label}`;
  // Btoa hanya menerima Latin-1; isi PDF di sini ASCII sehingga aman.
  return `data:application/pdf;base64,${btoa(body)}`;
}

function submissionOf(
  request: PurchaseRequest,
  quote: VendorQuote,
  round: QuoteRound,
  at: Date,
  factor: number,
): QuoteSubmission {
  const items = itemsOf(request, quote, factor);
  const total = money(items.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice), 0));
  const vendorSlug = quote.vendorName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24);
  return {
    id: `qs-${request.id}-${round.round}-${quote.vendorId}`,
    requestId: request.id,
    roundId: round.id,
    round: round.round,
    vendorId: quote.vendorId,
    vendorName: quote.vendorName,
    fileName: `penawaran-${vendorSlug}-r${round.round}.pdf`,
    fileSize: 180_000 + (quote.vendorName.length * 9_000),
    fileType: "application/pdf",
    total,
    leadTimeDays: quote.leadTimeDays,
    paymentTermDays: quote.paymentTermDays,
    items,
    submittedAt: iso(at),
    fileDataUrl: samplePdf(`${quote.vendorName} r${round.round}`),
    confidence: 0.86,
    notes: [],
  };
}

/** Kesimpulan otomatis awal — Purchasing boleh mengubahnya. */
export function autoConclusion(request: PurchaseRequest, submissions: QuoteSubmission[]): string {
  if (!submissions.length) return "";
  const byTotal = [...submissions].sort((a, b) => Number(a.total) - Number(b.total));
  const byLead = [...submissions].sort((a, b) => a.leadTimeDays - b.leadTimeDays);
  const cheapest = byTotal[0]!;
  const fastest = byLead[0]!;
  const best = byTotal.find((s) => s.leadTimeDays <= fastest.leadTimeDays + 3) ?? cheapest;
  return [
    `${submissions.length} penawaran masuk untuk ${request.lines.length} item.`,
    `Termurah: ${cheapest.vendorName} (Rp ${Number(cheapest.total).toLocaleString("id-ID")}, lead time ${cheapest.leadTimeDays} hari).`,
    `Tercepat: ${fastest.vendorName} (${fastest.leadTimeDays} hari, Rp ${Number(fastest.total).toLocaleString("id-ID")}).`,
    `Saran: ${best.vendorName} — harga Rp ${Number(best.total).toLocaleString("id-ID")} dengan lead time ${best.leadTimeDays} hari.`,
  ].join(" ");
}

/**
 * Bangun contoh putaran & penawaran dari request seed: satu putaran awal untuk semua request yang
 * punya penawaran, plus putaran negosiasi untuk request berstatus `negotiation`/`done`.
 */
export function buildQuoteSeed(requests: PurchaseRequest[], orders: PurchaseOrder[]): { rounds: QuoteRound[]; submissions: QuoteSubmission[]; conclusions: QuoteConclusion[]; links: { requestId: string; poId: string }[] } {
  const rounds: QuoteRound[] = [];
  const submissions: QuoteSubmission[] = [];
  const conclusions: QuoteConclusion[] = [];
  // Tautkan PO contoh ke permintaan `done` agar terminal menampilkan nomor PO-nya.
  const doneRequests = requests.filter((r) => r.status === "done");
  const links = doneRequests
    .map((r, i) => ({ requestId: r.id, poId: orders[i % Math.max(1, orders.length)]?.id ?? "" }))
    .filter((l) => l.poId);

  requests.forEach((request, index) => {
    if (!request.quotes.length) return;
    const createdAt = new Date(Date.now() - (12 - index) * 86_400_000);
    const negotiated = request.status === "negotiation" || request.status === "done";
    // Request `done` di seed sudah menjadi PO (contoh PO dari terminal).
    const hasOrder = request.status === "done";

    const round0: QuoteRound = {
      id: `qr-${request.id}-0`,
      requestId: request.id,
      round: 0,
      token: `${request.id}-0`,
      status: negotiated || hasOrder ? "closed" : "open",
      expiresAt: iso(new Date(createdAt.getTime() + 7 * 86_400_000)),
      createdAt: iso(createdAt),
      createdBy: "Dewi Anggraini",
      closedAt: negotiated || hasOrder ? iso(new Date(createdAt.getTime() + 3 * 86_400_000)) : undefined,
      closedBy: negotiated || hasOrder ? "Dewi Anggraini" : undefined,
    };
    rounds.push(round0);
    request.quotes.forEach((q) => submissions.push(submissionOf(request, q, round0, new Date(createdAt.getTime() + 86_400_000), 1)));

    if (negotiated) {
      const at = new Date(createdAt.getTime() + 4 * 86_400_000);
      const round1: QuoteRound = {
        id: `qr-${request.id}-1`,
        requestId: request.id,
        round: 1,
        token: `${request.id}-1`,
        status: hasOrder ? "closed" : "open",
        expiresAt: iso(new Date(at.getTime() + 7 * 86_400_000)),
        createdAt: iso(at),
        createdBy: "Dewi Anggraini",
        closedAt: hasOrder ? iso(new Date(at.getTime() + 2 * 86_400_000)) : undefined,
        closedBy: hasOrder ? "Dewi Anggraini" : undefined,
      };
      rounds.push(round1);
      // Negosiasi: harga turun ±8% dari penawaran awal.
      request.quotes.forEach((q) =>
        submissions.push(submissionOf(request, q, round1, new Date(at.getTime() + 86_400_000), 0.92)),
      );
    }

    const latestRound = rounds.filter((r) => r.requestId === request.id).sort((a, b) => b.round - a.round)[0]!;
    const latest = submissions.filter((s) => s.roundId === latestRound.id);
    conclusions.push({
      id: `qc-${request.id}`,
      requestId: request.id,
      text: autoConclusion(request, latest),
      updatedAt: iso(new Date(createdAt.getTime() + 5 * 86_400_000)),
      updatedBy: "Dewi Anggraini",
    });
  });

  return { rounds, submissions, conclusions, links };
}
