/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu surat jalan: konfirmasi (Sales) → picking (Gudang cabang, stok keluar) → bukti terima
 * (foto + nama penerima) → Diterima; retur dari sini; cetak tanpa harga.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUUpLeft, Camera, Check, Package, Printer, X } from "@phosphor-icons/react";
import { ActivityTrail, Button, Code, FieldGroup, LineItemsGrid, PageLayout, Section, Status, type LineColumn } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { useStockMap } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useCreateReturn, useDelivery, useDeliveryAction, useOrder, type DeliveryLine } from "../orders.api";
import { useCustomers, useDeliveryRole, useOrderLabels } from "../lib";
import { PodDialog, ReturnFormModal } from "../components/OrderDialogs";
import { NoteDialog } from "../components/QuotationDialogs";
import { DeliveryPrint } from "../components/DeliveryPrint";

export function DeliveryPage() {
  const { id } = useParams();
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const role = useDeliveryRole();
  const labels = useOrderLabels();
  const customers = useCustomers();
  const refs = useWarehouseRefs();
  const { formatDate, formatTime, formatDateTime } = useFormatters();
  const query = useDelivery(id);
  const d = query.data;
  const so = useOrder(d?.soId).data;
  const action = useDeliveryAction();
  const createReturn = useCreateReturn();
  const stock = useStockMap(d?.status === "picking" ? d.branchId : undefined, "stock").data;
  const [dialog, setDialog] = useState<"pod" | "cancel" | "return" | null>(null);
  const [printing, setPrinting] = useState(false);

  const columns = useMemo<LineColumn<DeliveryLine>[]>(
    () => [
      { id: "name", header: t("editor.item"), kind: "text", value: (r) => r.name },
      {
        id: "qty",
        header: t("print.qty"),
        kind: "qty",
        value: (r) => r.qty,
        uom: (r) => r.uom,
        note: (r) => (stock && r.type === "part" ? t("delivery.stockAt", { qty: Number(stock.get(r.refId!) ?? 0) }) : undefined),
        noteTone: (r) => (stock && r.type === "part" ? (Number(stock.get(r.refId!) ?? 0) < Number(r.qty) ? "danger" : "success") : undefined),
      },
    ],
    [t, stock],
  );

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !d) return <ErrorState title={t("delivery.notFound")} description={query.error?.message} />;

  const run = (kind: "confirm" | "pick" | "pod" | "cancel", payload?: object) =>
    action.mutate({ id: d.id, action: kind, payload }, { onSuccess: (r) => { setDialog(null); toast.success(t(`delivery.toast.${kind}`, { number: r.number })); } });
  const isWarehouse = role.warehouseOf(d.branchId);
  const customer = customers.byId.get(d.customerId);

  return (
    <PageLayout
      title={d.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={labels.delivery(d.status)} />
          <Button size="sm" variant="ghost" onClick={() => navigate("/sales/deliveries")}>
            <ArrowLeft />
            {t("back")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPrinting(true)}>
            <Printer />
            {t("delivery.print.button")}
          </Button>
        </div>
      }
      banner={
        <>
          {action.error ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {d.status === "waiting" ? <MessageStrip tone={isWarehouse ? "warning" : "info"}>{isWarehouse ? t("delivery.banner.waitingWarehouse") : t("delivery.banner.waiting")}</MessageStrip> : null}
          {d.status === "picking" ? <MessageStrip tone="warning">{isWarehouse ? t("delivery.banner.pickingYou") : t("delivery.banner.picking", { branch: refs.branchName(d.branchId) })}</MessageStrip> : null}
          {d.status === "in_transit" ? <MessageStrip tone="info">{t("delivery.banner.transit")}</MessageStrip> : null}
          {d.cancel ? <MessageStrip tone="danger">{t("delivery.banner.cancelled", { reason: d.cancel.reason, by: d.cancel.by })}</MessageStrip> : null}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {role.salesWrite && (d.status === "waiting" || d.status === "picking") ? (
            <Button size="sm" variant="ghost" onClick={() => setDialog("cancel")}>
              <X />
              {t("delivery.cancel")}
            </Button>
          ) : null}
          {role.salesWrite && !isWarehouse && d.status === "waiting" ? (
            <Button size="sm" onClick={() => run("confirm")} disabled={action.isPending}>
              <Check />
              {t("delivery.confirm")}
            </Button>
          ) : null}
          {isWarehouse && (d.status === "waiting" || d.status === "picking") ? (
            <Button size="sm" onClick={() => run("pick")} disabled={action.isPending}>
              <Package />
              {t("delivery.pick")}
            </Button>
          ) : null}
          {(role.salesWrite || isWarehouse) && d.status === "in_transit" ? (
            <Button size="sm" onClick={() => setDialog("pod")}>
              <Camera />
              {t("delivery.pod.button")}
            </Button>
          ) : null}
          {role.returnWrite && (d.status === "received" || d.status === "returned") ? (
            <Button size="sm" variant="outline" onClick={() => setDialog("return")}>
              <ArrowUUpLeft />
              {t("return.new")}
            </Button>
          ) : null}
        </div>
      }
      aside={
        <Section id="activity" title={t("aside.activity")} variant="plain">
          <ActivityTrail
            emptyLabel={t("aside.noActivity")}
            entries={[...d.activity].reverse().map((a, i) => ({ id: String(i), day: formatDate(a.at), time: formatTime(a.at), actor: a.userName, summary: t(`activity.${a.action}`, { defaultValue: a.action }) + (a.note ? ` — ${a.note}` : "") }))}
          />
        </Section>
      }
    >
      <div className="space-y-6">
        <Section id="header" title={t("delivery.header")}>
          <FieldGroup
            columns={3}
            fields={[
              { id: "customer", label: t("editor.customer"), value: customer ? <Link className="text-primary hover:underline" to={`/sales/customers/${customer.id}`}>{customer.name}</Link> : "—" },
              { id: "so", label: t("order.so"), value: <Link className="text-primary hover:underline" to={`/sales/orders/${d.soId}`}>{d.soNumber}</Link> },
              { id: "po", label: t("order.po"), value: so?.po.number ?? "—" },
              { id: "branch", label: t("delivery.fromBranch"), value: refs.branchName(d.branchId) },
              { id: "date", label: t("columns.date"), value: formatDate(d.createdAt) },
              { id: "number", label: t("columns.number"), value: <Code value={d.number} /> },
              { id: "shipTo", label: t("delivery.shipTo"), value: d.shipTo || "—", wide: true },
              ...(d.note ? [{ id: "note", label: t("terms.notes"), value: d.note, wide: true }] : []),
            ]}
          />
        </Section>
        <Section id="lines" title={t("delivery.lines")} flush>
          <LineItemsGrid rows={d.lines} columns={columns} rowKey={(r) => r.soLineId} emptyLabel={t("editor.empty")} />
        </Section>
        {d.pod ? (
          <Section id="pod" title={t("delivery.pod.title")}>
            <FieldGroup
              columns={3}
              fields={[
                { id: "receiver", label: t("delivery.pod.receiver"), value: d.pod.receiverName },
                { id: "at", label: t("delivery.pod.receivedAt"), value: formatDateTime(d.pod.receivedAt) },
                { id: "photo", label: t("delivery.pod.photo"), value: d.pod.photo.name },
                ...(d.pod.note ? [{ id: "note", label: t("terms.notes"), value: d.pod.note, wide: true }] : []),
              ]}
            />
          </Section>
        ) : null}
      </div>

      <PodDialog open={dialog === "pod"} onClose={() => setDialog(null)} pending={action.isPending} error={action.error} onSubmit={(body) => run("pod", body)} />
      <NoteDialog open={dialog === "cancel"} title={t("delivery.cancel")} label={t("order.cancelReason")} submitLabel={t("delivery.cancel")} required onClose={() => setDialog(null)} pending={action.isPending} error={action.error} onSubmit={(reason) => run("cancel", { reason })} />
      <ReturnFormModal
        delivery={d}
        open={dialog === "return"}
        onClose={() => setDialog(null)}
        pending={createReturn.isPending}
        error={createReturn.error}
        onSubmit={(body) => createReturn.mutate({ ...body, note: body.note || undefined }, { onSuccess: (r) => { setDialog(null); toast.success(t("return.toast.created", { number: r.number })); navigate(`/sales/returns?open=${r.id}`); } })}
      />
      <PrintPreview open={printing} onClose={() => setPrinting(false)} documentNumber={d.number}>
        <DeliveryPrint d={d} customer={customer} poNumber={so?.po.number} branchName={refs.branchName(d.branchId)} />
      </PrintPreview>
    </PageLayout>
  );
}
