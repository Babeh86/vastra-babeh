/**
 * KONTRAK + CLIENT Engineering — estimasi HPP di atas price request (006).
 * Engineering hanya menentukan HPP (biaya pokok); harga jual ditentukan Sales di quotation (004).
 *
 *   GET  /engineering/estimates?q=&status=&page=…      GET /engineering/estimates/summary
 *   GET  /engineering/estimates/{id}                   → PriceRequest (+ estimate rincian HPP)
 *   PUT  /engineering/estimates/{id}   EstimateBody    → simpan (on_process) | 422
 *   POST /engineering/estimates/{id}/submit            → waiting_approval | 422
 *   POST /engineering/estimates/{id}/approve           → estimated  (engineering.estimate.approve)
 *   POST /engineering/estimates/{id}/reject  { note }  → on_process
 *   POST /engineering/estimates/{id}/analyze { fileName } → { suggestions } (simulasi; parser CAD menyusul)
 *
 * HPP dihitung ulang server dengan `computeEstimate` yang sama dengan pratinjau editor.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "@ozwals/types";
import type { EstimateConsumable, EstimateIndirect, EstimateLabor, EstimateMaterial } from "@ozwals/utils";
import { client, getPage } from "@/core/api";
import { mapPriceRequest, type PriceRequest, type PriceRequestStatus } from "@/features/sales/sales.api";

export type { Estimate, PriceRequest, PriceRequestStatus } from "@/features/sales/sales.api";
export const ESTIMATE_STATUSES: PriceRequestStatus[] = ["requested", "on_process", "waiting_approval", "estimated", "quoted"];

export type EstimateBody = {
  material: EstimateMaterial[];
  labor: EstimateLabor[];
  consumable: EstimateConsumable[];
  indirect: EstimateIndirect;
  drawings: { name: string; size: number; type: string }[];
  note?: string;
};
export type AnalyzeSuggestion = { partId: string; qty: string; reason: string };

const E = "/engineering/estimates";
export const listEstimates = (query: ListQuery & { q?: string }) => getPage(E, query, mapPriceRequest);
export const getEstimate = async (id: string) => mapPriceRequest(await client.get(`${E}/${id}`));
export async function getEstimateSummary() {
  return client.get<{ requested: number; onProcess: number; waitingApproval: number; estimated: number }>(`${E}/summary`);
}
export const saveEstimate = async (id: string, body: EstimateBody) => mapPriceRequest(await client.put(`${E}/${id}`, body));
export const submitEstimate = async (id: string, body: EstimateBody) => mapPriceRequest(await client.post(`${E}/${id}/submit`, body));
export const estimateAction = async (id: string, action: "approve" | "reject", payload: object = {}) => mapPriceRequest(await client.post(`${E}/${id}/${action}`, payload));
export const analyzeDrawing = (id: string, fileName: string) => client.post<{ suggestions: AnalyzeSuggestion[]; simulated: boolean }>(`${E}/${id}/analyze`, { fileName });

const keys = { all: ["engineering", "estimates"] as const };
export const useEstimates = (query: ListQuery & { q?: string }) =>
  useQuery({ queryKey: [...keys.all, "list", query], queryFn: () => listEstimates(query), placeholderData: keepPreviousData });
export const useEstimate = (id: string | undefined) => useQuery({ queryKey: [...keys.all, "detail", id], queryFn: () => getEstimate(id!), enabled: !!id });
export const useEstimateSummary = () => useQuery({ queryKey: [...keys.all, "summary"], queryFn: getEstimateSummary });

function useRefresh() {
  const qc = useQueryClient();
  return (pr?: PriceRequest) => {
    if (pr) qc.setQueryData([...keys.all, "detail", pr.id], pr);
    void qc.invalidateQueries({ queryKey: ["engineering"] });
    void qc.invalidateQueries({ queryKey: ["sales"] }); // price request & quotation ikut
  };
}
export function useSaveEstimate() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: string; body: EstimateBody }) => saveEstimate(id, body), onSuccess: refresh });
}
export function useSubmitEstimate() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: string; body: EstimateBody }) => submitEstimate(id, body), onSuccess: refresh });
}
export function useEstimateAction() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, action, payload }: { id: string; action: "approve" | "reject"; payload?: object }) => estimateAction(id, action, payload), onSuccess: refresh });
}
