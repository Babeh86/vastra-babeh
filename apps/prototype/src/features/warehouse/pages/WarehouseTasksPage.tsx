/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Layar tugas gudang (003 revisi): satu daftar per cabang berisi picking SJ (005), goods receipt
 * (009), persetujuan bon pengambilan (007), dan penerimaan bon simpan (008).
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowSquareOut, ClipboardText, Package, Truck, Warehouse } from "@phosphor-icons/react";
import { Button, Code, DataTable, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useBonPengambilanAction, useBonSimpanReceive, useBonPengambilan, useBonSimpan, useWarehouseTasks, type BonPengambilan, type BonSimpan } from "../warehouse.api";
import { useWarehouseRefs } from "@/features/inventory/lib";

type Tab = "tasks" | "picking_slip" | "storage_slip";

export function WarehouseTasksPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const [tab, setTab] = useState<Tab>("tasks");

  const tasksQuery = useWarehouseTasks();
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const bp = useBonPengambilan().data ?? [];
  const bs = useBonSimpan().data ?? [];
  const bpAction = useBonPengambilanAction();
  const bsReceive = useBonSimpanReceive();

  const byKind = useMemo(() => {
    const count = (k: string) => tasks.filter((x) => x.kind === k).length;
    return { picking: count("picking"), receipt: count("receipt"), picking_slip: count("picking_slip"), storage_slip: count("storage_slip") };
  }, [tasks]);

  const taskColumns = useMemo<DataTableColumn<(typeof tasks)[number]>[]>(
    () => [
      { id: "kind", header: t("tasks.kind"), cell: ({ row }) => t(`tasks.kinds.${row.original.kind}`) },
      { id: "number", header: t("tasks.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "label", header: t("tasks.label"), cell: ({ row }) => row.original.label },
      { id: "branch", header: t("tasks.branch"), meta: { hideBelow: "md" }, cell: ({ row }) => refs.branchName(row.original.branchId) },
      {
        id: "action",
        header: "",
        cell: ({ row }) => (
          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(row.original.href); }}>
            <ArrowSquareOut /> {t("tasks.open")}
          </Button>
        ),
      },
    ],
    [t, refs, navigate],
  );

  const bpColumns = useMemo<DataTableColumn<BonPengambilan>[]>(
    () => [
      { id: "number", header: t("tasks.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "wo", header: t("tasks.wo"), cell: ({ row }) => <Code value={row.original.woNumber} /> },
      { id: "project", header: t("tasks.project"), meta: { hideBelow: "md" }, cell: ({ row }) => <Code value={row.original.projectNumber} /> },
      { id: "lines", header: t("tasks.items"), meta: { align: "end" }, cell: ({ row }) => String(row.original.lines.length) },
      { id: "by", header: t("tasks.by"), meta: { hideBelow: "lg" }, cell: ({ row }) => row.original.requestedBy },
      { id: "status", header: t("tasks.status"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`tasks.bpStatus.${row.original.status}`), tone: row.original.status === "approved" ? "success" : row.original.status === "rejected" ? "danger" : "warning" }} /> },
      {
        id: "action",
        header: "",
        cell: ({ row }) =>
          row.original.status === "submitted" ? (
            <div className="flex gap-2">
              <Button size="sm" disabled={bpAction.isPending} onClick={() => bpAction.mutate({ id: row.original.id, action: "approve" }, { onSuccess: () => toast.success(t("tasks.approved")), onError: (e) => toast.error(e.message) })}>
                {t("tasks.approve")}
              </Button>
              <Button size="sm" variant="outline" disabled={bpAction.isPending} onClick={() => bpAction.mutate({ id: row.original.id, action: "reject" }, { onSuccess: () => toast.success(t("tasks.rejected")), onError: (e) => toast.error(e.message) })}>
                {t("tasks.reject")}
              </Button>
            </div>
          ) : null,
      },
    ],
    [t, bpAction],
  );

  const bsColumns = useMemo<DataTableColumn<BonSimpan>[]>(
    () => [
      { id: "number", header: t("tasks.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "wo", header: t("tasks.wo"), cell: ({ row }) => <Code value={row.original.woNumber} /> },
      { id: "project", header: t("tasks.project"), meta: { hideBelow: "md" }, cell: ({ row }) => <Code value={row.original.projectNumber} /> },
      { id: "store", header: t("tasks.store"), cell: ({ row }) => t(`inventory:stores.${row.original.store}`) },
      { id: "status", header: t("tasks.status"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`tasks.bsStatus.${row.original.status}`), tone: row.original.status === "received" ? "success" : row.original.status === "approved" ? "info" : "warning" }} /> },
      {
        id: "action",
        header: "",
        cell: ({ row }) =>
          row.original.status === "approved" ? (
            <Button size="sm" disabled={bsReceive.isPending} onClick={() => bsReceive.mutate(row.original.id, { onSuccess: () => toast.success(t("tasks.received")), onError: (e) => toast.error(e.message) })}>
              {t("tasks.receive")}
            </Button>
          ) : null,
      },
    ],
    [t, bsReceive],
  );

  return (
    <PageShell
      title={t("tasks.title")}
      tabs={[
        { id: "tasks", label: t("tasks.tabs.all"), count: tasks.length },
        { id: "picking_slip", label: t("tasks.tabs.pickingSlip"), count: bp.filter((b) => b.status === "submitted").length },
        { id: "storage_slip", label: t("tasks.tabs.storageSlip"), count: bs.filter((b) => b.status === "approved").length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      cards={[
        { label: t("tasks.cards.picking"), value: String(byKind.picking), icon: Truck },
        { label: t("tasks.cards.receipt"), value: String(byKind.receipt), icon: Package },
        { label: t("tasks.cards.pickingSlip"), value: String(byKind.picking_slip), icon: ClipboardText, tone: "warning" },
        { label: t("tasks.cards.storageSlip"), value: String(byKind.storage_slip), icon: Warehouse, tone: "info" },
      ]}
    >
      {tab === "tasks" ? (
        <DataTable columns={taskColumns} data={tasks} getRowId={(row) => row.id} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      ) : tab === "picking_slip" ? (
        <DataTable columns={bpColumns} data={bp} getRowId={(row) => row.id} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      ) : (
        <DataTable columns={bsColumns} data={bs} getRowId={(row) => row.id} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      )}
    </PageShell>
  );
}
