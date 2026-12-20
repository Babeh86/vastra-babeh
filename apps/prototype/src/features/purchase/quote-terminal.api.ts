/**
 * KONTRAK + CLIENT Terminal Penawaran Vendor (009).
 *
 *   GET  /purchase/quote-requests?status=&q=          → QuoteRequestRow[]
 *   GET  /purchase/quote-requests/{requestId}         → QuoteTerminalDetail
 *   POST /purchase/quote-requests/{requestId}/link    → QuoteRound (token & masa berlaku)
 *   POST /purchase/quote-requests/{requestId}/link/close → QuoteRound
 *   PUT  /purchase/quote-requests/{requestId}/conclusion { text } → QuoteConclusion
 *   POST /purchase/quote-requests/{requestId}/negotiate → QuoteRound (putaran baru)
 *   POST /purchase/quote-requests/{requestId}/orders { quoteId } → PurchaseOrder (created)
 *   GET  /public/quotes/{token}                        → PublicQuote (tanpa login)
 *   POST /public/quotes/{token}/submissions            → QuoteSubmission (tanpa login)
 *
 * Vendor tidak punya akun: hanya memegang token link. Angka penawaran dianggap hasil pembacaan PDF
 * (simulasi) — diisi vendor saat upload dan bisa dikoreksi Purchasing.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "@ozwals/types";
import { client, getPage } from "@/core/api";
import type { PurchaseLine, PurchaseOrder, PurchaseRequest } from "./purchase.api";

export type QuoteRound = {
  id: string;
  requestId: string;
  round: number;
  token: string;
  status: "open" | "closed";
  expiresAt: string;
  createdAt: string;
  createdBy: string;
  closedAt?: string;
  closedBy?: string;
};

export type QuoteSubmissionItem = { partCode: string; partName: string; uom: string; qty: string; unitPrice: string };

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
  total: string;
  leadTimeDays: number;
  paymentTermDays: number;
  items: QuoteSubmissionItem[];
  submittedAt: string;
  corrected?: boolean;
  correctedAt?: string;
  correctedBy?: string;
  vendorCorrected?: boolean;
  /** PDF asli vendor (data URL). */
  fileDataUrl?: string;
  confidence?: number;
  notes?: string[];
};

export type QuoteConclusion = { id: string; requestId: string; text: string; updatedAt: string; updatedBy: string };

export type QuoteRequestRow = {
  requestId: string;
  number: string;
  title: string;
  originLabel: string;
  destinationLabel: string;
  itemCount: number;
  quoteCount: number;
  round: number;
  roundStatus: "open" | "closed" | "none";
  expiresAt?: string;
  poNumber?: string;
  status: PurchaseRequest["status"];
};

export type QuoteTerminalDetail = {
  request: PurchaseRequest;
  rounds: QuoteRound[];
  submissions: QuoteSubmission[];
  conclusion?: QuoteConclusion;
  po?: PurchaseOrder;
};

export type PublicQuote = {
  round: QuoteRound;
  request: { number: string; title: string; originLabel: string; destinationLabel: string };
  items: Pick<PurchaseLine, "partCode" | "partName" | "uom" | "qty">[];
  expired: boolean;
  submittedVendors: string[];
};

export type PublicSubmissionBody = {
  vendorName: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  /** PDF asli (data URL) — opsional, agar Purchasing bisa membuka file. */
  fileDataUrl?: string;
  total: string;
  leadTimeDays: number;
  paymentTermDays: number;
  /** Rincian hasil baca yang (mungkin) sudah dikoreksi vendor. */
  items?: { partCode: string; unitPrice: string }[];
  vendorCorrected?: boolean;
};

export type ParsedQuotePreview = {
  items: QuoteSubmissionItem[];
  total: string;
  leadTimeDays: number;
  paymentTermDays: number;
  confidence: number;
  notes: string[];
};

const B = "/purchase/quote-requests";
export const listQuoteRequests = (query: ListQuery & { q?: string } = {}) =>
  getPage<QuoteRequestRow, QuoteRequestRow>(B, query, (r) => r);
export const getQuoteTerminal = (requestId: string) => client.get<QuoteTerminalDetail>(`${B}/${requestId}`);
export const createQuoteLink = (requestId: string) => client.post<QuoteRound>(`${B}/${requestId}/link`, {});
export const closeQuoteLink = (requestId: string) => client.post<QuoteRound>(`${B}/${requestId}/link/close`, {});
export const saveConclusion = (requestId: string, text: string) => client.put<QuoteConclusion>(`${B}/${requestId}/conclusion`, { text });
export const requestNegotiation = (requestId: string) => client.post<QuoteRound>(`${B}/${requestId}/negotiate`, {});
export const createPoFromQuote = (requestId: string, quoteId: string) =>
  client.post<PurchaseOrder>(`${B}/${requestId}/orders`, { quoteId });

export const correctQuoteSubmission = (quoteId: string, body: { items?: { partCode: string; unitPrice: string }[]; leadTimeDays?: number; paymentTermDays?: number }) =>
  client.put<QuoteSubmission>(`/purchase/quote-submissions/${quoteId}`, body);
export const getPublicQuote = (token: string) => client.get<PublicQuote>(`/public/quotes/${token}`);
/** Minta sistem membaca PDF yang baru diunggah; hasilnya bisa dikoreksi vendor sebelum kirim. */
export const readPublicQuotePdf = (token: string, body: { fileName: string; fileSize: number; fileType: string }) =>
  client.post<ParsedQuotePreview>(`/public/quotes/${token}/read`, body);
export const submitPublicQuote = (token: string, body: PublicSubmissionBody) =>
  client.post<QuoteSubmission>(`/public/quotes/${token}/submissions`, body);

const KEY = ["purchase", "quote-terminal"] as const;

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["purchase"] });
    void qc.invalidateQueries({ queryKey: ["accounting"] });
  };
}

export const useQuoteRequests = (query: ListQuery & { q?: string } = {}) =>
  useQuery({ queryKey: [...KEY, "list", query], queryFn: () => listQuoteRequests(query), placeholderData: keepPreviousData });
export const useQuoteTerminal = (requestId: string | undefined) =>
  useQuery({ queryKey: [...KEY, "detail", requestId], queryFn: () => getQuoteTerminal(requestId!), enabled: !!requestId });

export type QuoteTerminalActionInput = {
  requestId: string;
  action: "link" | "close" | "negotiate" | "conclusion" | "createPo";
  text?: string;
  quoteId?: string;
};

export function useQuoteTerminalAction() {
  const refresh = useRefresh();
  return useMutation<QuoteRound | QuoteConclusion | PurchaseOrder, Error, QuoteTerminalActionInput>({
    mutationFn: (input) => {
      const { requestId, action } = input;
      if (action === "link") return createQuoteLink(requestId);
      if (action === "close") return closeQuoteLink(requestId);
      if (action === "negotiate") return requestNegotiation(requestId);
      if (action === "conclusion") return saveConclusion(requestId, input.text ?? "");
      return createPoFromQuote(requestId, input.quoteId!);
    },
    onSuccess: refresh,
  });
}
export function useCorrectQuoteSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ quoteId, body }: { quoteId: string; body: { items?: { partCode: string; unitPrice: string }[]; leadTimeDays?: number; paymentTermDays?: number } }) => correctQuoteSubmission(quoteId, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["purchase"] }),
  });
}

export const usePublicQuote = (token: string | undefined) =>
  useQuery({ queryKey: ["public-quote", token], queryFn: () => getPublicQuote(token!), enabled: !!token, retry: false });

export function useReadPublicQuotePdf() {
  return useMutation({
    mutationFn: ({ token, body }: { token: string; body: { fileName: string; fileSize: number; fileType: string } }) => readPublicQuotePdf(token, body),
  });
}

export function useSubmitPublicQuote() {
  return useMutation({
    mutationFn: ({ token, body }: { token: string; body: PublicSubmissionBody }) => submitPublicQuote(token, body),
  });
}
