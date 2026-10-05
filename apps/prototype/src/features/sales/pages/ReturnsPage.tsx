/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Retur penjualan: dibuat dari surat jalan yang Diterima, diterima fisik oleh Gudang cabang
 * (salah part → stok, reject → gudang reject), lalu bisa dibuatkan SO pengganti.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowsClockwise, Check, Plus, X } from "@phosphor-icons/react";
import { Badge, Button, Code, DataTable, DateValue, PageShell, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { toast } from "sonner";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useCreateReturn, useDeliveries, useReplacementOrder, useReturnAction, useReturns, type ReturnStatus, type SalesReturn } from "../orders.api";
import { useCustomers, useDeliveryRole, useOrderLabels } from "../lib";
import { ReturnFormModal } from "../components/OrderDialogs";
import { NoteDialog } from "../components/QuotationDialogs";

type Tab = "all" | ReturnStatus;

export function ReturnsPage() {
  const { t } = useTranslation("sales");
  const labels = useOrderLabels();
  const customers = useCustomers();
  const role = useDeliveryRole();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>("all");
  const [creating, setCreating] = useState(false);
  const query = useReturns({ filter: { status: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });
  const received = useDeliveries({ filter: { status: "received" } }).data?.rows ?? [];
  const returned = useDeliveries({ filter: { status: "returned" } }).data?.rows ?? [];
  const createReturn = useCreateReturn();
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const openId = params.get("open");

  const columns = useMemo<DataTableColumn<SalesReturn>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "customer",
        header: t("columns.customer"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{customers.nameOf(row.original.customerId)}</span>
            <span className="text-xs text-muted-foreground">{row.original.deliveryNumber}</span>
          </div>
        ),
      },
      {
        id: "reason",
        header: t("return.reason"),
        cell: ({ row }) => (
          <span className="flex flex-wrap gap-1">
            {[...new Set(row.original.lines.map((l) => l.reason))].map((r) => (
              <Badge key={r} variant={r === "reject" ? "danger" : "warning"}>
                {t(`return.reasons.${r}`)}
              </Badge>
            ))}
          </span>
        ),
      },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={labels.ret(row.original.status)} /> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.createdAt} /> },
    ],
    [t, customers, labels],
  );

  return (
    <PageShell
      title={t("return.title")}
      action={
        role.returnWrite ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            {t("return.new")}
          </Button>
        ) : undefined
      }
      tabs={[
        { id: "all", label: t("tabs.all") },
        { id: "submitted", label: t("return.status.submitted") },
        { id: "received", label: t("return.status.received") },
        { id: "cancelled", label: t("return.status.cancelled") },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      showSearch={false}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => setParams({ open: row.id })}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("return.empty"), noRecordsDescription: t("return.emptyHint") }}
      />
      <ReturnDetail ret={rows.find((r) => r.id === openId) ?? null} onClose={() => setParams({})} />
      <ReturnFormModal
        deliveries={[...received, ...returned]}
        open={creating}
        onClose={() => setCreating(false)}
        pending={createReturn.isPending}
        error={createReturn.error}
        onSubmit={(body) => createReturn.mutate({ ...body, note: body.note || undefined }, { onSuccess: (r) => { setCreating(false); toast.success(t("return.toast.created", { number: r.number })); setParams({ open: r.id }); } })}
      />
    </PageShell>
  );
}

function ReturnDetail({ ret, onClose }: { ret: SalesReturn | null; onClose: () => void }) {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const labels = useOrderLabels();
  const refs = useWarehouseRefs();
  const role = useDeliveryRole();
  const action = useReturnAction();
  const replacement = useReplacementOrder();
  const [cancelling, setCancelling] = useState(false);
  if (!ret) return null;
  const isWarehouse = role.warehouseOf(ret.branchId);

  return (
    <DetailModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={ret.number}
      description={`${ret.deliveryNumber} · ${ret.soNumber} · ${refs.branchName(ret.branchId)}`}
      status={<Status status={labels.ret(ret.status)} />}
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          {role.returnWrite && ret.status === "submitted" ? (
            <Button size="sm" variant="ghost" onClick={() => setCancelling(true)}>
              <X />
              {t("return.cancel")}
            </Button>
          ) : null}
          {isWarehouse && ret.status === "submitted" ? (
            <Button size="sm" disabled={action.isPending} onClick={() => action.mutate({ id: ret.id, action: "receive" }, { onSuccess: (r) => toast.success(t("return.toast.received", { number: r.number })) })}>
              <Check />
              {t("return.receive")}
            </Button>
          ) : null}
          {role.orderWrite && ret.status !== "cancelled" && !ret.replacementSoId ? (
            <Button size="sm" variant="outline" disabled={replacement.isPending} onClick={() => replacement.mutate(ret.id, { onSuccess: (so) => { toast.success(t("return.toast.replacement", { number: so.number })); navigate(`/sales/orders/${so.id}`); } })}>
              <ArrowsClockwise />
              {t("return.replacement")}
            </Button>
          ) : null}
          {ret.replacementSoId ? (
            <Button size="sm" variant="ghost" onClick={() => navigate(`/sales/orders/${ret.replacementSoId}`)}>
              {t("return.openReplacement")}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4 text-sm">
        {action.error ?? replacement.error ? <MessageStrip tone="danger">{(action.error ?? replacement.error)!.message}</MessageStrip> : null}
        {ret.status === "submitted" ? <MessageStrip tone="warning">{isWarehouse ? t("return.banner.youReceive") : t("return.banner.waiting", { branch: refs.branchName(ret.branchId) })}</MessageStrip> : null}
        <table className="w-full">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 font-medium">{t("editor.item")}</th>
              <th className="pb-2 text-right font-medium">{t("return.qty")}</th>
              <th className="pb-2 font-medium">{t("return.reason")}</th>
              <th className="pb-2 font-medium">{t("return.effect")}</th>
            </tr>
          </thead>
          <tbody>
            {ret.lines.map((l) => (
              <tr key={l.soLineId} className="border-t border-border">
                <td className="py-2">{l.name}</td>
                <td className="py-2 text-right">
                  <Qty value={l.qty} uom={l.uom} />
                </td>
                <td className="py-2">
                  <Badge variant={l.reason === "reject" ? "danger" : "warning"}>{t(`return.reasons.${l.reason}`)}</Badge>
                </td>
                <td className="py-2 text-muted-foreground">{t(`return.effects.${l.reason}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {ret.note ? <p>{ret.note}</p> : null}
        <p className="text-xs text-muted-foreground">
          <Link className="text-primary hover:underline" to={`/sales/deliveries/${ret.deliveryId}`}>{ret.deliveryNumber}</Link> · <Link className="text-primary hover:underline" to={`/sales/orders/${ret.soId}`}>{ret.soNumber}</Link>
        </p>
      </div>
      <NoteDialog
        open={cancelling}
        title={t("return.cancel")}
        label={t("order.cancelReason")}
        submitLabel={t("return.cancel")}
        required
        onClose={() => setCancelling(false)}
        pending={action.isPending}
        error={action.error}
        onSubmit={(reason) => action.mutate({ id: ret.id, action: "cancel", payload: { reason } }, { onSuccess: () => setCancelling(false) })}
      />
    </DetailModal>
  );
}
