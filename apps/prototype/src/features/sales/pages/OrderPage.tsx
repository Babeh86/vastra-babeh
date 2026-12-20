/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu Sales Order: baris dengan qty terkirim/diterima/diretur/sisa dan stok cabang, konfirmasi
 * (PO sesuai? + cek stok), buat surat jalan, batal, dokumen terkait.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle, Package, Truck, X } from "@phosphor-icons/react";
import { ActivityTrail, Badge, Button, Code, FieldGroup, LineItemsGrid, PageLayout, Section, Status, TotalsPanel, type LineColumn, type TotalRow } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { useSellableStock } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useCreateDelivery, useOrder, useOrderAction, type OrderLine } from "../orders.api";
import { useCustomers, useDeliveryRole, useOrderLabels } from "../lib";
import { ConfirmOrderDialog, DeliveryFormModal } from "../components/OrderDialogs";
import { NoteDialog } from "../components/QuotationDialogs";

export function OrderPage() {
  const { id } = useParams();
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const role = useDeliveryRole();
  const labels = useOrderLabels();
  const customers = useCustomers();
  const refs = useWarehouseRefs();
  const stock = useSellableStock().data;
  const { formatDate, formatTime } = useFormatters();
  const query = useOrder(id);
  const action = useOrderAction();
  const createDelivery = useCreateDelivery();
  const [dialog, setDialog] = useState<"confirm" | "delivery" | "cancel" | null>(null);
  const so = query.data;

  const columns = useMemo<LineColumn<OrderLine>[]>(
    () => [
      {
        id: "name",
        header: t("editor.item"),
        kind: "custom",
        value: (r) => r.name,
        render: (r) => (
          <div className="flex flex-col">
            <span className="font-medium">{r.name}</span>
            <span className="text-xs text-muted-foreground">{t(`lineType.${r.type}`)}</span>
          </div>
        ),
      },
      { id: "qty", header: t("order.columns.ordered"), kind: "qty", value: (r) => r.qty, uom: (r) => r.uom },
      { id: "shipped", header: t("order.columns.shipped"), kind: "qty", value: (r) => (r.type === "service" ? null : r.shipped), empty: "—" },
      { id: "received", header: t("order.columns.received"), kind: "qty", value: (r) => (r.type === "service" ? null : r.received), empty: "—" },
      { id: "returned", header: t("order.columns.returned"), kind: "qty", value: (r) => (r.type === "service" ? null : r.returned), empty: "—", zeroLabel: "—" },
      {
        id: "remaining",
        header: t("order.columns.remaining"),
        kind: "qty",
        value: (r) => (r.type === "service" ? null : r.remaining),
        empty: "—",
        zeroLabel: "—",
        note: (r) => {
          if (r.type !== "part" || Number(r.remaining) <= 0 || !so) return undefined;
          const have = stock?.get(r.refId!)?.get(so.branchId) ?? 0;
          return have < Number(r.remaining) ? t("order.stockShort", { qty: have }) : t("order.stockOk", { qty: have });
        },
        noteTone: (r) => {
          if (r.type !== "part" || !so) return undefined;
          return (stock?.get(r.refId!)?.get(so.branchId) ?? 0) < Number(r.remaining) ? "danger" : "success";
        },
      },
      { id: "price", header: t("editor.unitPrice"), kind: "money", value: (r) => r.unitPrice },
      { id: "amount", header: t("editor.amount"), kind: "money", value: (r) => r.amount, total: so?.totals.subtotal },
    ],
    [t, so, stock],
  );

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !so) return <ErrorState title={t("order.notFound")} description={query.error?.message} />;

  const customer = customers.byId.get(so.customerId);
  const isWarehouse = role.warehouseOf(so.branchId);
  const canMarkReady = isWarehouse && (so.status === "confirmed" || so.status === "in_ppic");
  const canDeliver = role.salesWrite && ["ready", "partially_delivered"].includes(so.displayStatus) && so.lines.some((l) => l.type !== "service" && Number(l.remaining) > 0);
  const totalRows: TotalRow[] = [
    { id: "subtotal", label: t("totals.subtotal"), value: so.totals.subtotal },
    ...(Number(so.discountPct) > 0 ? [{ id: "discount", label: t("totals.discount", { pct: Number(so.discountPct) }), value: so.totals.discount, negative: true }, { id: "dpp", label: t("totals.dpp"), value: so.totals.dpp }] : []),
    ...(so.ppn ? [{ id: "ppn", label: t("totals.ppn"), value: so.totals.ppnAmount }] : []),
    { id: "total", label: t("totals.total"), value: so.totals.total, emphasis: true, divider: true },
  ];

  return (
    <PageLayout
      title={so.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={labels.order(so.displayStatus)} />
          <Button size="sm" variant="ghost" onClick={() => navigate("/sales/orders")}>
            <ArrowLeft />
            {t("back")}
          </Button>
        </div>
      }
      banner={
        <>
          {action.error ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {so.status === "open" ? <MessageStrip tone="warning">{t("order.banner.open")}</MessageStrip> : null}
          {so.status === "in_ppic" ? <MessageStrip tone="info">{t("order.banner.ppic")}</MessageStrip> : null}
          {so.status === "ready" ? <MessageStrip tone="success">{t("order.banner.ready", { branch: refs.branchName(so.branchId) })}</MessageStrip> : null}
          {so.cancel ? <MessageStrip tone="danger">{t("order.banner.cancelled", { reason: so.cancel.reason, by: so.cancel.by })}</MessageStrip> : null}
        </>
      }
      footerActions={
        role.orderWrite || role.salesWrite || isWarehouse ? (
          <div className="flex flex-wrap justify-end gap-2">
            {role.orderWrite && so.status !== "cancelled" && so.deliveries.every((d) => d.status === "cancelled") ? (
              <Button size="sm" variant="ghost" onClick={() => setDialog("cancel")}>
                <X />
                {t("order.cancel")}
              </Button>
            ) : null}
            {role.orderWrite && so.status === "open" ? (
              <Button size="sm" onClick={() => setDialog("confirm")}>
                <CheckCircle />
                {t("order.confirmButton")}
              </Button>
            ) : null}
            {canMarkReady ? (
              <Button
                size="sm"
                onClick={() =>
                  action.mutate(
                    { id: so.id, action: "ready", payload: {} },
                    { onSuccess: (r) => toast.success(t("order.toast.ready", { number: r.number })) },
                  )
                }
                disabled={action.isPending}
              >
                <Package />
                {t("order.readyButton")}
              </Button>
            ) : null}
            {canDeliver ? (
              <Button size="sm" onClick={() => setDialog("delivery")}>
                <Truck />
                {t("delivery.new")}
              </Button>
            ) : null}
          </div>
        ) : undefined
      }
      aside={
        <div className="space-y-6">
          <Section id="docs" title={t("order.related")} variant="plain">
            <ul className="space-y-2 text-sm">
              {so.quotationId ? (
                <li>
                  {t("order.fromQuotation")} <Link className="text-primary hover:underline" to={`/sales/quotations/${so.quotationId}`}>{so.quotationNumber}</Link>
                </li>
              ) : null}
              {so.replacementOf ? <li>{t("order.replacementOf", { number: so.replacementOf })}</li> : null}
              {so.deliveries.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2">
                  <Link className="text-primary hover:underline" to={`/sales/deliveries/${d.id}`}>{d.number}</Link>
                  <Status status={labels.delivery(d.status)} />
                </li>
              ))}
              {so.returns.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <Link className="text-primary hover:underline" to={`/sales/returns?open=${r.id}`}>{r.number}</Link>
                  <Status status={labels.ret(r.status)} />
                </li>
              ))}
              {!so.deliveries.length && !so.returns.length && !so.quotationId ? <li className="text-muted-foreground">—</li> : null}
            </ul>
          </Section>
          <Section id="activity" title={t("aside.activity")} variant="plain">
            <ActivityTrail
              emptyLabel={t("aside.noActivity")}
              entries={[...so.activity].reverse().map((a, i) => ({ id: String(i), day: formatDate(a.at), time: formatTime(a.at), actor: a.userName, summary: t(`activity.${a.action}`, { defaultValue: a.action }) + (a.note ? ` — ${a.note}` : "") }))}
            />
          </Section>
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="header" title={t("order.header")}>
          <FieldGroup
            columns={3}
            fields={[
              { id: "customer", label: t("editor.customer"), value: customer ? <Link className="text-primary hover:underline" to={`/sales/customers/${customer.id}`}>{customer.name}</Link> : "—" },
              { id: "po", label: t("order.po"), value: <span>{so.po.number} · {formatDate(so.po.date)} <span className="text-xs text-muted-foreground">({so.po.fileName})</span></span> },
              { id: "kind", label: t("columns.kind"), value: <Badge variant="outline">{t(`kind.${so.kind}`)}</Badge> },
              { id: "branch", label: t("order.branch"), value: refs.branchName(so.branchId) },
              { id: "sales", label: t("columns.sales"), value: so.salesName },
              { id: "date", label: t("columns.date"), value: formatDate(so.date) },
              { id: "term", label: t("terms.paymentDays"), value: so.terms.paymentDays ? t("terms.paymentLine", { days: so.terms.paymentDays }) : t("terms.cashLine") },
              { id: "number", label: t("columns.number"), value: <Code value={so.number} /> },
            ]}
          />
        </Section>
        <Section id="lines" title={t("order.lines")} flush>
          <LineItemsGrid rows={so.lines} columns={columns} rowKey={(r) => r.id} totalLabel={t("totals.subtotal")} emptyLabel={t("editor.empty")} />
        </Section>
        <Section id="totals" title={t("totals.title")}>
          <TotalsPanel rows={totalRows} currency="IDR" width="fill" />
        </Section>
      </div>

      <ConfirmOrderDialog
        so={so}
        open={dialog === "confirm"}
        onClose={() => setDialog(null)}
        pending={action.isPending}
        error={action.error}
        onConfirm={(matches, note) =>
          action.mutate(
            { id: so.id, action: "confirm", payload: { matches, note } },
            {
              onSuccess: (r) => {
                setDialog(null);
                toast.success(matches ? t(r.status === "in_ppic" ? "order.toast.ppic" : "order.toast.confirmed", { number: r.number }) : t("order.toast.notMatching", { number: r.number }));
                if (!matches && r.quotationId) navigate(`/sales/quotations/${r.quotationId}`);
              },
            },
          )
        }
      />
      <DeliveryFormModal
        so={so}
        open={dialog === "delivery"}
        onClose={() => setDialog(null)}
        pending={createDelivery.isPending}
        error={createDelivery.error}
        onSubmit={(body) =>
          createDelivery.mutate(
            { soId: so.id, lines: body.lines, shipTo: body.shipTo || undefined, note: body.note || undefined },
            {
              onSuccess: (d) => {
                setDialog(null);
                toast.success(t("delivery.toast.created", { number: d.number }));
                navigate(`/sales/deliveries/${d.id}`);
              },
            },
          )
        }
      />
      <NoteDialog
        open={dialog === "cancel"}
        title={t("order.cancel")}
        label={t("order.cancelReason")}
        submitLabel={t("order.cancel")}
        required
        onClose={() => setDialog(null)}
        pending={action.isPending}
        error={action.error}
        onSubmit={(reason) => action.mutate({ id: so.id, action: "cancel", payload: { reason } }, { onSuccess: (r) => { setDialog(null); toast.success(t("order.toast.cancelled", { number: r.number })); } })}
      />
    </PageLayout>
  );
}
