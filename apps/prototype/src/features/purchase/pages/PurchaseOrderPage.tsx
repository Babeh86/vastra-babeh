/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Pembelian — Detail PO: data vendor, baris, penerimaan, serta aksi Setujui / Kirim ke vendor /
 * Tutup / Cetak. Penutupan membuat draft AP di Accounting.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, PaperPlaneTilt, Printer, Lock } from "@phosphor-icons/react";
import { Button, Code, DateValue, Money, PageLayout, Qty, Section, Status } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { toast } from "sonner";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useGoodsReceipts } from "../purchase.api";
import { useApprovePurchaseOrder, useClosePurchaseOrder, usePurchaseOrder, useSendPurchaseOrder } from "../purchase.api";
import { usePurchaseLabels } from "../lib";
import { NoteDialog } from "@/features/sales/components/QuotationDialogs";
import { PurchaseOrderPrint } from "../components/PurchaseOrderPrint";

export function PurchaseOrderPage() {
  const { id } = useParams();
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const labels = usePurchaseLabels();
  const query = usePurchaseOrder(id);
  const receipts = useGoodsReceipts({ pageSize: 200 }).data?.rows ?? [];
  const approve = useApprovePurchaseOrder();
  const send = useSendPurchaseOrder();
  const close = useClosePurchaseOrder();
  const [printing, setPrinting] = useState(false);
  const [closing, setClosing] = useState(false);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("orders.notFound")} description={query.error?.message} />;
  const po = query.data;

  // Qty diterima per baris dari Goods Receipt PO ini.
  const received = new Map<string, number>();
  receipts
    .filter((gr) => gr.poNumber === po.number)
    .flatMap((gr) => gr.lines)
    .forEach((l) => received.set(l.partCode ?? l.partName, (received.get(l.partCode ?? l.partName) ?? 0) + Number(l.received || 0)));
  const fullyReceived = po.lines.every((l) => (received.get(l.partCode) ?? 0) >= Number(l.qty));

  const canApprove = po.status === "waiting_approval";
  const canSend = po.status === "created" || po.status === "approved";
  const canClose = po.status === "sent" || po.status === "partial" || po.status === "approved" || po.status === "received";
  const error = approve.error ?? send.error ?? close.error;

  return (
    <PageLayout
      title={po.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={labels.po(po.status)} />
          <Button size="sm" variant="outline" onClick={() => setPrinting(true)}>
            <Printer /> {t("orders.print")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate("/purchase/orders")}>
            <ArrowLeft /> {t("orders.back")}
          </Button>
        </div>
      }
      banner={
        <>
          {error ? <MessageStrip tone="danger">{error.message}</MessageStrip> : null}
          {po.sentAt ? <MessageStrip tone="info">{t("orders.sentInfo", { by: po.sentBy ?? "—", at: new Date(po.sentAt).toLocaleString() })}</MessageStrip> : null}
          {po.closedAt ? <MessageStrip tone="success">{t("orders.closedInfo", { by: po.closedBy ?? "—", at: new Date(po.closedAt).toLocaleString() })}{po.closeReason ? ` · ${po.closeReason}` : ""}</MessageStrip> : null}
          {canClose && !fullyReceived ? <MessageStrip tone="warning">{t("orders.notFullyReceived")}</MessageStrip> : null}
        </>
      }
      footerActions={
        canApprove || canSend || canClose ? (
          <div className="flex flex-wrap justify-end gap-2">
            {canApprove ? (
              <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate(po.id, { onSuccess: () => toast.success(t("orders.approvedToast", { number: po.number })) })}>
                <Check /> {t("orders.approve")}
              </Button>
            ) : null}
            {canSend ? (
              <Button size="sm" disabled={send.isPending} onClick={() => send.mutate(po.id, { onSuccess: () => toast.success(t("orders.sentToast", { number: po.number })) })}>
                <PaperPlaneTilt /> {t("orders.send")}
              </Button>
            ) : null}
            {canClose ? (
              <Button size="sm" variant="outline" disabled={close.isPending} onClick={() => setClosing(true)}>
                <Lock /> {t("orders.close")}
              </Button>
            ) : null}
          </div>
        ) : undefined
      }
      aside={
        <div className="space-y-6">
          <Section id="info" title={t("orders.info")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("columns.vendor")} value={po.vendorName} />
              {po.vendor?.address ? <Row label={t("orders.vendorAddress")} value={`${po.vendor.address}${po.vendor.city ? `, ${po.vendor.city}` : ""}`} /> : null}
              {po.vendor?.contactName || po.vendor?.phone ? <Row label={t("orders.vendorContact")} value={[po.vendor?.contactName, po.vendor?.phone].filter(Boolean).join(" · ")} /> : null}
              <Row label={t("orders.term")} value={`${po.vendor?.paymentTermDays ?? 30} ${t("poPrint.days")}`} />
              {po.dueDate ? <Row label={t("orders.dueDate")} value={<DateValue value={po.dueDate} />} /> : null}
              <Row label={t("columns.destination")} value={po.destinationLabel} />
              <Row label={t("orders.orderDate")} value={<DateValue value={po.orderDate} />} />
              <Row label={t("columns.expected")} value={<DateValue value={po.expectedDate} />} />
              {po.requestNumber ? (
                <Row
                  label={t("orders.request")}
                  value={
                    <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => navigate(`/purchase/quotes/${po.requestId}`)}>
                      {po.requestNumber}
                    </button>
                  }
                />
              ) : null}
            </dl>
          </Section>
        </div>
      }
    >
      <Section id="lines" title={t("orders.lines")} flush>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">{t("columns.code")}</th>
                <th className="py-2 pr-3 font-medium">{t("columns.part")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("columns.qty")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("orders.received")}</th>
                <th className="py-2 pr-3 text-right font-medium">{t("columns.price")}</th>
                <th className="py-2 pr-4 text-right font-medium">{t("columns.total")}</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((l) => {
                const got = received.get(l.partCode) ?? 0;
                return (
                  <tr key={l.id} className="border-t border-border">
                    <td className="px-4 py-2"><Code value={l.partCode} /></td>
                    <td className="py-2 pr-3">{l.partName}</td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.qty} uom={l.uom} /></td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      <span className={got >= Number(l.qty) ? "text-success-on-tint" : got > 0 ? "text-warning-on-tint" : "text-muted-foreground"}>{got}</span>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Money value={l.unitPrice} /></td>
                    <td className="py-2 pr-4 text-right tabular-nums"><Money value={l.total} weight="medium" /></td>
                  </tr>
                );
              })}
              <tr className="border-t border-border">
                <td colSpan={5} className="px-4 py-2 text-right font-medium">{t("columns.total")}</td>
                <td className="py-2 pr-4 text-right font-semibold tabular-nums"><Money value={po.total} weight="medium" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <NoteDialog
        open={closing}
        title={t("orders.closeTitle")}
        label={fullyReceived ? t("orders.closeReasonOptional") : t("orders.closeReasonRequired")}
        submitLabel={t("orders.close")}
        required={!fullyReceived}
        onClose={() => setClosing(false)}
        pending={close.isPending}
        error={close.error}
        onSubmit={(reason) =>
          close.mutate(
            { id: po.id, reason: reason.trim() || undefined },
            { onSuccess: () => { setClosing(false); toast.success(t("orders.closedToast", { number: po.number })); } },
          )
        }
      />
      <PrintPreview open={printing} onClose={() => setPrinting(false)} documentNumber={po.number}>
        <PurchaseOrderPrint po={po} />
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
