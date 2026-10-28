/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Layar tugas gudang (003 revisi): satu daftar per cabang berisi picking SJ (005), goods receipt
 * (009), persetujuan bon pengambilan (007), dan penerimaan bon simpan (008).
 * Semua kartu dan baris dapat diklik menuju dokumen sumbernya.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowSquareOut, ClipboardText, Package, Truck, Warehouse } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, FieldGroup, PageShell, Qty, Section, Status, type DataTableColumn } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { useBonSimpanReceive, useBonPengambilan, useBonSimpan, useWarehouseTasks, type BonPengambilan, type BonSimpan } from "../warehouse.api";
import { useWarehouseRefs } from "@/features/inventory/lib";

type Tab = "tasks" | "picking_slip" | "storage_slip";

export function WarehouseTasksPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const [tab, setTab] = useState<Tab>("tasks");
  const [storage, setStorage] = useState<BonSimpan | null>(null);

  const tasksQuery = useWarehouseTasks();
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const bp = useBonPengambilan().data ?? [];
  const bs = useBonSimpan().data ?? [];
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
      { id: "status", header: t("tasks.status"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`tasks.bpStatus.${row.original.status}`), tone: row.original.status === "approved" ? "success" : row.original.status === "rejected" ? "danger" : row.original.status === "cancelled" ? "neutral" : "warning" }} /> },
      {
        id: "action",
        header: "",
        cell: ({ row }) => (
          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/warehouse/bon-pengambilan/${row.original.id}`); }}>
            <ArrowSquareOut /> {row.original.status === "submitted" ? t("tasks.review") : t("tasks.open")}
          </Button>
        ),
      },
    ],
    [t, navigate],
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
            <Button size="sm" disabled={bsReceive.isPending} onClick={(e) => { e.stopPropagation(); bsReceive.mutate(row.original.id, { onSuccess: () => toast.success(t("tasks.received")), onError: (e2) => toast.error(e2.message) }); }}>
              {t("tasks.receive")}
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setStorage(row.original); }}>
              <ArrowSquareOut /> {t("tasks.open")}
            </Button>
          ),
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
        { label: t("tasks.cards.picking"), value: String(byKind.picking), icon: Truck, onClick: () => navigate("/sales/deliveries"), active: false },
        { label: t("tasks.cards.receipt"), value: String(byKind.receipt), icon: Package, onClick: () => navigate("/purchase/receipts"), active: false },
        { label: t("tasks.cards.pickingSlip"), value: String(byKind.picking_slip), icon: ClipboardText, tone: "warning", onClick: () => setTab("picking_slip"), active: tab === "picking_slip" },
        { label: t("tasks.cards.storageSlip"), value: String(byKind.storage_slip), icon: Warehouse, tone: "info", onClick: () => setTab("storage_slip"), active: tab === "storage_slip" },
      ]}
    >
      {tab === "tasks" ? (
        <DataTable
          columns={taskColumns}
          data={tasks}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(row.href)}
          bordered={false}
          labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }}
        />
      ) : tab === "picking_slip" ? (
        <DataTable
          columns={bpColumns}
          data={bp}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(`/warehouse/bon-pengambilan/${row.id}`)}
          bordered={false}
          labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }}
        />
      ) : (
        <DataTable
          columns={bsColumns}
          data={bs}
          getRowId={(row) => row.id}
          onRowClick={(row) => setStorage(row)}
          bordered={false}
          labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }}
        />
      )}

      <DetailModal
        open={!!storage}
        onOpenChange={(o) => !o && setStorage(null)}
        title={storage?.number ?? ""}
        description={storage ? t("tasks.storageOf", { wo: storage.woNumber, project: storage.projectNumber }) : undefined}
        size="lg"
        footer={
          storage?.status === "approved" ? (
            <Button
              size="sm"
              disabled={bsReceive.isPending}
              onClick={() => bsReceive.mutate(storage.id, { onSuccess: () => { toast.success(t("tasks.received")); setStorage(null); }, onError: (e) => toast.error(e.message) })}
            >
              <Package /> {t("tasks.receive")}
            </Button>
          ) : undefined
        }
      >
        {storage ? (
          <div className="space-y-4">
            <Section id="head" title={t("tasks.storageHead")} variant="plain">
              <FieldGroup
                columns={2}
                fields={[
                  { id: "wo", label: t("tasks.wo"), value: <Code value={storage.woNumber} /> },
                  { id: "project", label: t("tasks.project"), value: <Code value={storage.projectNumber} /> },
                  { id: "store", label: t("tasks.store"), value: t(`inventory:stores.${storage.store}`) },
                  { id: "created", label: t("tasks.created"), value: <DateValue value={storage.createdAt} /> },
                ]}
              />
            </Section>
            <Section id="lines" title={t("tasks.storageLines")} flush>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 font-medium">{t("tasks.partCode")}</th>
                      <th className="py-2 pr-3 font-medium">{t("tasks.partName")}</th>
                      <th className="py-2 pr-4 text-right font-medium">{t("tasks.qty")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {storage.lines.map((l) => (
                      <tr key={l.partCode} className="border-t border-border">
                        <td className="px-4 py-2"><Code value={l.partCode} /></td>
                        <td className="py-2 pr-3">{l.partName}</td>
                        <td className="py-2 pr-4 text-right tabular-nums"><Qty value={l.qty} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
            {storage.status !== "approved" ? <MessageStrip tone="info">{t("tasks.storageDone")}</MessageStrip> : null}
          </div>
        ) : null}
      </DetailModal>
    </PageShell>
  );
}
