/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Gudang — Detail Bon Pengambilan: setujui sebagian (qty per baris dibatasi stok), tolak dengan
 * alasan, dan terima retur sisa bahan dari produksi.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Package, X } from "@phosphor-icons/react";
import { Badge, Button, Code, DateValue, Input, PageLayout, Qty, Section, Status } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { partQueries } from "@/features/master/master.api";
import { useStockMap } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useBonPengambilanAction, useBonPengambilanDetail, useReceiveMaterialReturn, type BonPengambilan, type MaterialReturn } from "../warehouse.api";
import { NoteDialog } from "@/features/sales/components/QuotationDialogs";

const TONE: Record<BonPengambilan["status"], "neutral" | "success" | "danger"> = {
  submitted: "neutral",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};
const RET_TONE: Record<MaterialReturn["status"], "neutral" | "success" | "danger"> = {
  submitted: "neutral",
  received: "success",
  cancelled: "danger",
};

export function WarehouseBonPage() {
  const { id } = useParams();
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const query = useBonPengambilanDetail(id);
  const action = useBonPengambilanAction();
  const receiveReturn = useReceiveMaterialReturn();
  const partsQuery = partQueries.useLookup().data?.rows;
  const bon = query.data;
  const stock = useStockMap(bon?.branchId, "stock").data;
  const [qty, setQty] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!bon) return;
    setQty(Object.fromEntries(bon.lines.map((l) => [l.partCode, l.qty])));
  }, [bon]);

  const partOf = useMemo(() => new Map((partsQuery ?? []).map((p) => [p.code, p])), [partsQuery]);
  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !bon) return <ErrorState title={t("bonDetail.notFound")} description={query.error?.message} />;

  const availableOf = (partCode: string) => {
    const part = partOf.get(partCode);
    return part ? Number(stock?.get(part.id) ?? 0) : 0;
  };
  const pending = bon.status === "submitted";
  const error = action.error instanceof ApiError ? action.error : null;
  const fe = (field: string) => error?.fieldErrors?.[field]?.[0];

  return (
    <PageLayout
      title={bon.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={{ id: bon.status, label: t(`bonDetail.status.${bon.status}`), tone: TONE[bon.status] }} />
          <Button size="sm" variant="ghost" onClick={() => navigate("/warehouse/tasks")}>
            <ArrowLeft /> {t("bonDetail.back")}
          </Button>
        </div>
      }
      banner={
        <>
          {action.error && !(action.error instanceof ApiError && action.error.fieldErrors) ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {error?.fieldErrors ? <MessageStrip tone="danger">{t("bonDetail.checkFields")}</MessageStrip> : null}
          {bon.rejectedReason ? <MessageStrip tone="danger">{t("bonDetail.rejected", { reason: bon.rejectedReason })}</MessageStrip> : null}
          {bon.status === "approved" ? <MessageStrip tone="success">{t("bonDetail.approvedInfo", { by: bon.issuedBy ?? "—" })}</MessageStrip> : null}
          {pending ? <MessageStrip tone="info">{t("bonDetail.pendingHint")}</MessageStrip> : null}
        </>
      }
      footerActions={
        pending ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setRejecting(true)}>
              <X /> {t("bonDetail.reject")}
            </Button>
            <Button
              size="sm"
              disabled={action.isPending}
              onClick={() => action.mutate({ id: bon.id, action: "approve", body: { lines: Object.entries(qty).map(([partCode, q]) => ({ partCode, qty: q })), receiverName: bon.requestedBy } }, { onSuccess: () => toast.success(t("bonDetail.approvedToast")) })}
            >
              <Check /> {t("bonDetail.approve")}
            </Button>
          </div>
        ) : undefined
      }
      aside={
        <div className="space-y-6">
          <Section id="summary" title={t("bonDetail.summary")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("bonDetail.wo")} value={<Code value={bon.woNumber} />} />
              <Row label={t("bonDetail.project")} value={bon.projectNumber} />
              <Row label={t("bonDetail.branch")} value={refs.branchName(bon.branchId)} />
              <Row label={t("bonDetail.requestedBy")} value={bon.requestedBy} />
              <Row label={t("bonDetail.createdAt")} value={<DateValue value={bon.createdAt} />} />
            </dl>
          </Section>
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="lines" title={t("bonDetail.lines")} flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("bonDetail.material")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("bonDetail.requested")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("bonDetail.stock")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("bonDetail.issued")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("bonDetail.diff")}</th>
                </tr>
              </thead>
              <tbody>
                {bon.lines.map((l) => {
                  const stockQty = availableOf(l.partCode);
                  const issued = bon.status === "approved" ? Number(l.issuedQty ?? 0) : Number(qty[l.partCode] ?? l.qty);
                  const diff = Number(l.qty) - issued;
                  const idx = bon.lines.indexOf(l);
                  return (
                    <tr key={l.partCode} className="border-t border-border align-middle">
                      <td className="px-4 py-2">
                        <div className="flex flex-col">
                          <span className="font-medium">{l.partName}</span>
                          <Code value={l.partCode} />
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.qty} uom={l.uom} /></td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        <span className={stockQty <= 0 ? "text-danger" : undefined}>
                          <Qty value={String(stockQty)} uom={l.uom} />
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {pending ? (
                          <>
                            <Input
                              aria-label={`${l.partCode} ${t("bonDetail.issued")}`}
                              inputMode="decimal"
                              value={qty[l.partCode] ?? ""}
                              onChange={(e) => setQty((cur) => ({ ...cur, [l.partCode]: e.target.value.replace(",", ".") }))}
                              className={`ml-auto w-24 text-right tabular-nums ${fe(`lines.${idx}.qty`) ? "border-danger" : ""}`}
                            />
                            {fe(`lines.${idx}.qty`) ? <span className="mt-1 block text-xs text-danger">{fe(`lines.${idx}.qty`)}</span> : null}
                          </>
                        ) : (
                          <Qty value={String(l.issuedQty ?? 0)} uom={l.uom} weight="medium" />
                        )}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {diff > 0 ? <Qty value={String(diff)} uom={l.uom} tone="danger" /> : <span className="text-muted-foreground">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pending ? <p className="px-4 py-2 text-xs text-muted-foreground">{t("bonDetail.partialHint")}</p> : null}
        </Section>

        <Section id="returns" title={t("bonDetail.returns")} flush>
          {!bon.returns?.length ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">{t("bonDetail.noReturns")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">{t("bonDetail.returnNumber")}</th>
                    <th className="py-2 pr-3 font-medium">{t("bonDetail.returnLines")}</th>
                    <th className="py-2 pr-3 font-medium">{t("bonDetail.statusLabel")}</th>
                    <th className="py-2 pr-4 text-right font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {bon.returns.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      <td className="px-4 py-2"><Code value={r.number} /></td>
                      <td className="py-2 pr-3 text-muted-foreground">{r.lines.map((l) => `${l.partName} × ${l.qty}`).join(", ")}</td>
                      <td className="py-2 pr-3"><Badge variant={RET_TONE[r.status]}>{t(`bonDetail.returnStatus.${r.status}`)}</Badge></td>
                      <td className="py-2 pr-4 text-right">
                        {r.status === "submitted" ? (
                          <Button size="sm" disabled={receiveReturn.isPending} onClick={() => receiveReturn.mutate(r.id, { onSuccess: () => toast.success(t("bonDetail.returnReceived")) })}>
                            <Package /> {t("bonDetail.receiveReturn")}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>

      <NoteDialog
        open={rejecting}
        title={t("bonDetail.reject")}
        label={t("bonDetail.rejectReason")}
        submitLabel={t("bonDetail.reject")}
        required
        onClose={() => setRejecting(false)}
        pending={action.isPending}
        error={action.error}
        onSubmit={(reason) => action.mutate({ id: bon.id, action: "reject", body: reason }, { onSuccess: () => { setRejecting(false); toast.success(t("bonDetail.rejectedToast")); } })}
      />
    </PageLayout>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
