/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * PPIC — Detail Bon Pengambilan: qty diminta vs qty dikeluarkan gudang, alasan penolakan,
 * pembatalan (selama belum disetujui), retur sisa bahan, dan cetak.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUUpLeft, Printer, X } from "@phosphor-icons/react";
import { ActivityTrail, Badge, Button, Code, DateValue, PageLayout, Qty, Section, Status } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useBon, useCancelBon, useCancelReturn, useCreateBonReturn, type PpicBon, type MaterialReturn } from "../ppic.api";
import { BonPrint } from "../components/BonPrint";
import { ReturnDialog } from "../components/ReturnDialog";
import { NoteDialog } from "@/features/sales/components/QuotationDialogs";

const TONE: Record<PpicBon["status"], "neutral" | "success" | "danger"> = {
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

export function PpicBonPage() {
  const { id } = useParams();
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const { formatDate, formatTime } = useFormatters();
  const query = useBon(id);
  const cancelBon = useCancelBon();
  const createReturn = useCreateBonReturn();
  const cancelReturn = useCancelReturn();
  const [printing, setPrinting] = useState(false);
  const [dialog, setDialog] = useState<"cancel" | "return" | null>(null);
  const bon = query.data;

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !bon) return <ErrorState title={t("bonDetail.notFound")} description={query.error?.message} />;

  const canCancel = bon.status === "submitted";
  const canReturn = bon.status === "approved" && bon.lines.some((l) => Number(l.issuedQty ?? 0) > 0);
  const returns = bon.returns ?? [];

  return (
    <PageLayout
      title={bon.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={{ id: bon.status, label: t(`bons.status.${bon.status}`), tone: TONE[bon.status] }} />
          <Button size="sm" variant="outline" onClick={() => setPrinting(true)}>
            <Printer /> {t("bonDetail.print")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate("/ppic/bons")}>
            <ArrowLeft /> {t("detail.back")}
          </Button>
        </div>
      }
      banner={
        <>
          {cancelBon.error ? <MessageStrip tone="danger">{cancelBon.error.message}</MessageStrip> : null}
          {bon.rejectedReason ? <MessageStrip tone="danger">{t("bonDetail.rejected", { reason: bon.rejectedReason })}</MessageStrip> : null}
          {bon.cancel ? <MessageStrip tone="info">{t("bonDetail.cancelled", { reason: bon.cancel.reason, by: bon.cancel.by })}</MessageStrip> : null}
          {bon.status === "approved" ? <MessageStrip tone="success">{t("bonDetail.approvedInfo", { by: bon.issuedBy ?? "—", at: bon.issuedAt ? `${formatDate(bon.issuedAt)} ${formatTime(bon.issuedAt)}` : "—" })}</MessageStrip> : null}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {canCancel ? (
            <Button size="sm" variant="ghost" onClick={() => setDialog("cancel")}>
              <X /> {t("bonDetail.cancel")}
            </Button>
          ) : null}
          {canReturn ? (
            <Button size="sm" onClick={() => setDialog("return")}>
              <ArrowUUpLeft /> {t("bonDetail.createReturn")}
            </Button>
          ) : null}
        </div>
      }
      aside={
        <div className="space-y-6">
          <Section id="summary" title={t("bonDetail.summary")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("bons.wo")} value={<Code value={bon.woNumber} />} />
              <Row label={t("bonDetail.project")} value={bon.projectNumber} />
              <Row label={t("bonDetail.branch")} value={refs.branchName(bon.branchId)} />
              <Row label={t("bonDetail.requestedBy")} value={bon.requestedBy} />
              <Row label={t("bonDetail.createdAt")} value={<DateValue value={bon.createdAt} />} />
            </dl>
          </Section>
          <Section id="activity" title={t("aside.activity")} variant="plain">
            <ActivityTrail
              emptyLabel={t("aside.noActivity")}
              entries={[
                { at: bon.createdAt, who: bon.requestedBy, what: t("bonDetail.trail.created") },
                ...(bon.issuedAt ? [{ at: bon.issuedAt, who: bon.issuedBy ?? "—", what: t("bonDetail.trail.approved") }] : []),
                ...(bon.status === "rejected" ? [{ at: bon.createdAt, who: "—", what: t("bonDetail.trail.rejected") }] : []),
                ...(bon.cancel ? [{ at: bon.cancel.at, who: bon.cancel.by, what: t("bonDetail.trail.cancelled") }] : []),
              ]
                .sort((a, b) => a.at.localeCompare(b.at))
                .reverse()
                .map((e, i) => ({ id: String(i), day: formatDate(e.at), time: formatTime(e.at), actor: e.who, summary: e.what }))}
            />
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
                  <th className="px-4 py-2 font-medium">{t("bonPrint.code")}</th>
                  <th className="py-2 pr-3 font-medium">{t("bonPrint.material")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("bonDetail.requested")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{t("bonDetail.issued")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("bonDetail.diff")}</th>
                </tr>
              </thead>
              <tbody>
                {bon.lines.map((l) => {
                  const issued = Number(l.issuedQty ?? 0);
                  const diff = Number(l.qty) - issued;
                  return (
                    <tr key={l.partCode} className="border-t border-border">
                      <td className="px-4 py-2"><Code value={l.partCode} /></td>
                      <td className="py-2 pr-3">{l.partName}</td>
                      <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.qty} uom={l.uom} /></td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {bon.status === "approved" ? <Qty value={String(issued)} uom={l.uom} weight="medium" /> : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {bon.status === "approved" && diff > 0 ? <Qty value={String(diff)} uom={l.uom} tone="danger" /> : <span className="text-muted-foreground">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="returns" title={t("bonDetail.returns")} flush>
          {returns.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">{t("bonDetail.noReturns")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">{t("bonDetail.returnNumber")}</th>
                    <th className="py-2 pr-3 font-medium">{t("bonDetail.returnLines")}</th>
                    <th className="py-2 pr-3 font-medium">{t("columns.status")}</th>
                    <th className="py-2 pr-3 font-medium">{t("bonDetail.returnDate")}</th>
                    <th className="py-2 pr-4 text-right font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {returns.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      <td className="px-4 py-2"><Code value={r.number} /></td>
                      <td className="py-2 pr-3 text-muted-foreground">{r.lines.map((l) => `${l.partName} × ${l.qty}`).join(", ")}</td>
                      <td className="py-2 pr-3"><Badge variant={RET_TONE[r.status]}>{t(`bonDetail.returnStatus.${r.status}`)}</Badge></td>
                      <td className="py-2 pr-3"><DateValue value={r.createdAt} /></td>
                      <td className="py-2 pr-4 text-right">
                        {r.status === "submitted" ? (
                          <Button size="sm" variant="ghost" disabled={cancelReturn.isPending} onClick={() => cancelReturn.mutate({ id: r.id, reason: t("bonDetail.cancelReturnReason") }, { onSuccess: () => toast.success(t("bonDetail.returnCancelled")) })}>
                            {t("bonDetail.cancelReturn")}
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
        open={dialog === "cancel"}
        title={t("bonDetail.cancel")}
        label={t("bonDetail.cancelReason")}
        submitLabel={t("bonDetail.cancel")}
        required
        onClose={() => setDialog(null)}
        pending={cancelBon.isPending}
        error={cancelBon.error}
        onSubmit={(reason) => cancelBon.mutate({ id: bon.id, reason }, { onSuccess: () => { setDialog(null); toast.success(t("bonDetail.cancelledToast")); } })}
      />
      <ReturnDialog
        bon={bon}
        open={dialog === "return"}
        onClose={() => setDialog(null)}
        pending={createReturn.isPending}
        error={createReturn.error}
        onSubmit={(body) => createReturn.mutate({ bonId: bon.id, ...body }, { onSuccess: () => { setDialog(null); toast.success(t("bonDetail.returnCreated")); } })}
      />
      <PrintPreview open={printing} onClose={() => setPrinting(false)} documentNumber={bon.number}>
        <BonPrint bon={bon} branchName={refs.branchName(bon.branchId)} />
      </PrintPreview>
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
