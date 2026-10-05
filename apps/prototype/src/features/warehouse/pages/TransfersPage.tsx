/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Transfer antar cabang: Diminta → (asal setujui & kirim) Dalam Perjalanan → (tujuan terima)
 * Diterima; atau Dibatalkan dengan alasan. Detail dibuka sebagai modal dengan aksinya.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Plus, Truck, X } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, PageShell, Qty, Status, Textarea, type DataTableColumn, type StatusDescriptor } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { toast } from "sonner";
import { partQueries } from "@/features/master/master.api";
import { useStockMap } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useTransferAction, useTransferCounts, useTransfers, type Transfer, type TransferStatus } from "../warehouse.api";
import { TransferFormModal } from "../components/TransferFormModal";
import { generalError } from "../lib";

const TONE: Record<TransferStatus, StatusDescriptor["tone"]> = { requested: "warning", in_transit: "info", received: "success", cancelled: "neutral" };
type Tab = "in" | "out" | "all";

export function TransfersPage() {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const canWrite = useHasPermission("warehouse.transfer.write");
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const creating = params.get("new") === "1";
  const query = useTransfers({ q: search, filter: { direction: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });
  const counts = useTransferCounts().data;
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const statusOf = (s: TransferStatus): StatusDescriptor => ({ id: s, label: t(`transfer.status.${s}`), tone: TONE[s] });

  const columns = useMemo<DataTableColumn<Transfer>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "route",
        header: t("transfer.route"),
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-2">
            {refs.branchName(row.original.fromBranchId)}
            <ArrowRight className="text-muted-foreground" />
            {refs.branchName(row.original.toBranchId)}
          </span>
        ),
      },
      { id: "lines", header: t("transfer.items"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => row.original.lines.length },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={statusOf(row.original.status)} /> },
      {
        id: "requested",
        header: t("transfer.requestedAt"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <DateValue value={row.original.requested.at} kind="instant" />
            <span className="text-xs text-muted-foreground">{row.original.requested.userName}</span>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- statusOf derives from t
    [t, refs],
  );

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "in", label: t("transfer.tabs.in"), count: counts?.incoming || undefined },
    { id: "out", label: t("transfer.tabs.out"), count: counts?.outgoing || undefined },
    { id: "all", label: t("transfer.tabs.all") },
  ];

  return (
    <PageShell
      title={t("transfer.title")}
      action={
        canWrite ? (
          <Button size="sm" onClick={() => setParams({ new: "1" })}>
            <Plus />
            {t("transfer.new")}
          </Button>
        ) : undefined
      }
      tabs={tabs}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => setOpenId(row.id)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("transfer.empty"), noRecordsDescription: "" }}
      />
      <TransferDetail transfer={rows.find((r) => r.id === openId) ?? null} onClose={() => setOpenId(null)} statusOf={statusOf} />
      <TransferFormModal
        open={creating}
        prefill={{ fromBranchId: params.get("from") ?? undefined, partId: params.get("part") ?? undefined }}
        onClose={() => setParams({})}
      />
    </PageShell>
  );
}

function TransferDetail({ transfer, onClose, statusOf }: { transfer: Transfer | null; onClose: () => void; statusOf: (s: TransferStatus) => StatusDescriptor }) {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const canWrite = useHasPermission("warehouse.transfer.write");
  const action = useTransferAction();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const partRows = partQueries.useLookup().data?.rows;
  const stock = useStockMap(transfer?.status === "requested" ? transfer.fromBranchId : undefined, "stock").data;
  if (!transfer) return null;

  const mine = (branchId: string) => refs.isSuperadmin || refs.myBranchId === branchId;
  const run = (kind: "approve" | "receive" | "cancel") =>
    action.mutate(
      { id: transfer.id, action: kind, reason: kind === "cancel" ? reason : undefined },
      {
        onSuccess: () => {
          toast.success(t(`transfer.done.${kind}`, { number: transfer.number }));
          setCancelling(false);
          setReason("");
        },
      },
    );
  const open = transfer.status === "requested" || transfer.status === "in_transit";
  const steps = [
    { key: "requested", stamp: transfer.requested },
    { key: "approved", stamp: transfer.approved },
    { key: "received", stamp: transfer.received },
    { key: "cancelled", stamp: transfer.cancelled },
  ].filter((s) => s.stamp);

  return (
    <DetailModal
      open
      onOpenChange={(o) => {
        if (!o) {
          action.reset();
          setCancelling(false);
          onClose();
        }
      }}
      title={transfer.number}
      description={`${refs.branchName(transfer.fromBranchId)} → ${refs.branchName(transfer.toBranchId)}`}
      status={<Status status={statusOf(transfer.status)} />}
      footer={
        canWrite && open ? (
          <div className="flex w-full flex-wrap justify-end gap-2">
            {(mine(transfer.fromBranchId) || mine(transfer.toBranchId)) && !cancelling ? (
              <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
                <X />
                {t("transfer.cancel")}
              </Button>
            ) : null}
            {transfer.status === "requested" && mine(transfer.fromBranchId) ? (
              <Button size="sm" onClick={() => run("approve")} disabled={action.isPending}>
                <Truck />
                {t("transfer.approve")}
              </Button>
            ) : null}
            {transfer.status === "in_transit" && mine(transfer.toBranchId) ? (
              <Button size="sm" onClick={() => run("receive")} disabled={action.isPending}>
                <Check />
                {t("transfer.receive")}
              </Button>
            ) : null}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {generalError(action.error) ? <MessageStrip tone="danger">{generalError(action.error)}</MessageStrip> : null}
        {transfer.status === "requested" && !mine(transfer.fromBranchId) ? <MessageStrip tone="info">{t("transfer.waitingSource", { branch: refs.branchName(transfer.fromBranchId) })}</MessageStrip> : null}
        {transfer.status === "in_transit" && !mine(transfer.toBranchId) ? <MessageStrip tone="info">{t("transfer.waitingDestination", { branch: refs.branchName(transfer.toBranchId) })}</MessageStrip> : null}
        {transfer.note ? <p className="text-sm">{transfer.note}</p> : null}
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 font-medium">{t("columns.part")}</th>
              <th className="pb-2 text-right font-medium">{t("columns.qty")}</th>
              {stock ? <th className="pb-2 text-right font-medium">{t("transfer.availableAtSource")}</th> : null}
            </tr>
          </thead>
          <tbody>
            {transfer.lines.map((l) => {
              const p = partRows?.find((x) => x.id === l.partId);
              const available = stock?.get(l.partId) ?? "0";
              return (
                <tr key={l.partId} className="border-t border-border">
                  <td className="py-2">
                    <span className="font-medium">{p?.name ?? l.partId}</span>
                    <span className="block text-xs text-muted-foreground">{p?.code}</span>
                  </td>
                  <td className="py-2 text-right">
                    <Qty value={l.qty} />
                  </td>
                  {stock ? (
                    <td className="py-2 text-right">
                      <Qty value={available} tone={Number(available) < Number(l.qty) ? "danger" : "muted"} />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
        <ol className="space-y-2 border-l border-border pl-4 text-sm">
          {steps.map((s) => (
            <li key={s.key}>
              <span className="font-medium">{t(`transfer.steps.${s.key}`)}</span> · {s.stamp!.userName} · <DateValue value={s.stamp!.at} kind="instant" />
              {s.key === "cancelled" && transfer.cancelled ? <span className="block text-muted-foreground">{transfer.cancelled.reason}</span> : null}
            </li>
          ))}
        </ol>
        {cancelling ? (
          <div className="space-y-2 rounded-[var(--radius-card)] border border-border p-3">
            <label htmlFor="cancel-reason" className="text-sm font-medium">
              {t("transfer.cancelReason")}
            </label>
            <Textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setCancelling(false)}>
                {t("back")}
              </Button>
              <Button size="sm" variant="destructive" disabled={!reason.trim() || action.isPending} onClick={() => run("cancel")}>
                {t("transfer.confirmCancel")}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </DetailModal>
  );
}
