/**
 * @floorplan P-03 â€” A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Layar tugas gudang (003 revisi, 013): antrean kerja per cabang dari picking SJ (005), goods receipt
 * (009/012), bon pengambilan (007), dan bon simpan (008) â€” lengkap dengan KPI dari dokumen sumber,
 * pencarian/filter, riwayat, dan penugasan ringan.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowSquareOut, ClipboardText, Package, Truck, UserPlus, Warehouse } from "@phosphor-icons/react";
import { Badge, Button, Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import {
  useBonPengambilan,
  useBonPengambilanAction,
  useBonSimpan,
  useTaskHistory,
  useTaskSummary,
  useWarehouseTasks,
  type BonPengambilan,
  type BonSimpan,
  type TaskHistoryRow,
  type WarehouseTask,
} from "../warehouse.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { NoteDialog } from "@/features/sales/components/QuotationDialogs";
import { TaskDetailModal, type TaskSelection } from "../components/TaskDetailModal";
import { TaskMetaDialog } from "../components/TaskMetaDialog";
import { ApproveBonDialog } from "../components/ApproveBonDialog";
import { PickDialog } from "../components/PickDialog";
import { ReceiptFromTaskDialog } from "../components/ReceiptFromTaskDialog";

type Tab = "tasks" | "picking_slip" | "storage_slip" | "done";
type Kind = "picking" | "receipt" | "";
const PRIORITY_TONE = { urgent: "danger", high: "warning", normal: "neutral" } as const;

export function WarehouseTasksPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const canWrite = useHasPermission("warehouse.movement.write");
  const [tab, setTab] = useState<Tab>("tasks");
  const [kind, setKind] = useState<Kind>("");
  const [branchFilter, setBranchFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<TaskSelection | null>(null);
  const [receivingPoId, setReceivingPoId] = useState<string | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [approvingBon, setApprovingBon] = useState<BonPengambilan | null>(null);
  const [rejectingBon, setRejectingBon] = useState<BonPengambilan | null>(null);
  const [metaTask, setMetaTask] = useState<WarehouseTask | null>(null);

  const summary = useTaskSummary().data;
  const query = useWarehouseTasks({ q: search, kind: tab === "tasks" ? kind : "", branchId: branchFilter, from, to });
  const tasks = useMemo(() => query.data ?? [], [query.data]);
  const history = useTaskHistory(from, to);
  const bpQuery = useBonPengambilan();
  const bsQuery = useBonSimpan();
  const bp = useMemo(() => bpQuery.data ?? [], [bpQuery.data]);
  const bs = useMemo(() => bsQuery.data ?? [], [bsQuery.data]);
  const bpAction = useBonPengambilanAction();

  const filteredBp = useMemo(() => bp.filter((b) => (!branchFilter || b.branchId === branchFilter) && (!search || b.number.toLowerCase().includes(search.toLowerCase()) || b.woNumber.toLowerCase().includes(search.toLowerCase()))), [bp, branchFilter, search]);
  const filteredBs = useMemo(() => bs.filter((b) => (!branchFilter || b.branchId === branchFilter) && (!search || b.number.toLowerCase().includes(search.toLowerCase()) || b.woNumber.toLowerCase().includes(search.toLowerCase()))), [bs, branchFilter, search]);
  // Riwayat disaring di klien: nomor/label (server hanya memfilter tanggal).
  const filteredHistory = useMemo(
    () => (history.data ?? []).filter((h) => !search || h.number.toLowerCase().includes(search.toLowerCase()) || h.label.toLowerCase().includes(search.toLowerCase())),
    [history.data, search],
  );

  /** Klik riwayat: bon dibuka sebagai detail, dokumen lain pindah halaman. */
  const openHistory = (row: TaskHistoryRow) => {
    if (row.kind === "picking_slip") {
      const bon = bp.find((b) => b.id === row.refId);
      if (bon) return setSelected({ kind: "bon_pengambilan", bon });
    }
    if (row.kind === "storage_slip") {
      const bon = bs.find((b) => b.id === row.refId);
      if (bon) return setSelected({ kind: "bon_simpan", bon });
    }
    navigate(row.href);
  };

  const openTask = (task: WarehouseTask) => {
    if (task.kind === "receipt") {
      setReceivingPoId(task.id.replace(/^gr-/, ""));
      return;
    }
    if (task.kind === "picking") {
      setPickingId(task.id.replace(/^pick-/, ""));
      return;
    }
    if (task.kind === "picking_slip") {
      const bon = bp.find((b) => b.number === task.number);
      if (bon) return setSelected({ kind: "bon_pengambilan", bon });
    }
    if (task.kind === "storage_slip") {
      const bon = bs.find((b) => b.number === task.number);
      if (bon) return setSelected({ kind: "bon_simpan", bon });
    }
    setSelected({ kind: "task", task });
  };

  const pickCard = (next: Tab, nextKind: Kind = "") => {
    setTab(next);
    setKind(nextKind);
  };

  const priorityCell = (p: WarehouseTask["priority"]) => <Badge variant={PRIORITY_TONE[p]}>{t(`tasks.priority.${p}`)}</Badge>;

  const taskColumns = useMemo<DataTableColumn<WarehouseTask>[]>(
    () => [
      { id: "kind", header: t("tasks.kind"), cell: ({ row }) => t(`tasks.kinds.${row.original.kind}`) },
      { id: "number", header: t("tasks.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "label", header: t("tasks.label"), cell: ({ row }) => row.original.label },
      { id: "priority", header: t("tasks.meta.priority"), cell: ({ row }) => priorityCell(row.original.priority) },
      { id: "assignee", header: t("tasks.meta.assignee"), meta: { hideBelow: "lg" }, cell: ({ row }) => row.original.assignee ?? <span className="text-muted-foreground">â€”</span> },
      { id: "branch", header: t("tasks.branch"), meta: { hideBelow: "md" }, cell: ({ row }) => refs.branchName(row.original.branchId) },
      {
        id: "action",
        header: "",
        cell: ({ row }) => (
          <div className="flex gap-1">
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); openTask(row.original); }}>
              <ArrowSquareOut /> {t("tasks.open")}
            </Button>
            {canWrite ? (
              <Button size="iconSm" variant="ghost" aria-label={t("tasks.meta.title", { number: row.original.number })} onClick={(e) => { e.stopPropagation(); setMetaTask(row.original); }}>
                <UserPlus />
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handler stabil atas state modal
    [t, refs, canWrite],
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
        cell: ({ row }) => (
          <div className="flex gap-2">
            {row.original.status === "submitted" ? (
              <>
                <Button size="sm" disabled={bpAction.isPending} onClick={(e) => { e.stopPropagation(); setApprovingBon(row.original); }}>
                  {t("tasks.approve")}
                </Button>
                <Button size="sm" variant="outline" disabled={bpAction.isPending} onClick={(e) => { e.stopPropagation(); setRejectingBon(row.original); }}>
                  {t("tasks.reject")}
                </Button>
              </>
            ) : null}
            {/* Halaman bon (WIP): retur sisa bahan + riwayat keputusan */}
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/warehouse/bon-pengambilan/${row.original.id}`); }}>
              <ArrowSquareOut /> {t("tasks.open")}
            </Button>
          </div>
        ),
      },
    ],
    [t, bpAction.isPending, navigate],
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
        cell: ({ row }) => (
          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/warehouse/bon-simpan/${row.original.id}`); }}>
            <ArrowSquareOut /> {t("tasks.open")}
          </Button>
        ),
      },
    ],
    [t, navigate],
  );

  const historyColumns = useMemo<DataTableColumn<TaskHistoryRow>[]>(
    () => [
      { id: "kind", header: t("tasks.kind"), cell: ({ row }) => t(`tasks.kinds.${row.original.kind}`) },
      { id: "number", header: t("tasks.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "label", header: t("tasks.label"), cell: ({ row }) => row.original.label },
      { id: "result", header: t("tasks.history.result"), cell: ({ row }) => <Status status={{ id: row.original.result, label: t(`tasks.historyResult.${row.original.result}`), tone: row.original.result === "rejected" || row.original.result === "gr_replacement" ? "danger" : "success" }} /> },
      { id: "actor", header: t("tasks.history.actor"), cell: ({ row }) => row.original.actor },
      { id: "at", header: t("tasks.history.at"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.at.slice(0, 10)} /> },
      { id: "branch", header: t("tasks.branch"), meta: { hideBelow: "lg" }, cell: ({ row }) => refs.branchName(row.original.branchId) },
    ],
    [t, refs],
  );

  const selectClass = "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

  return (
    <PageShell
      title={t("tasks.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("tasks.search")}
      tabs={[
        { id: "tasks", label: t("tasks.tabs.all"), count: tasks.length },
        { id: "picking_slip", label: t("tasks.tabs.pickingSlip"), count: filteredBp.filter((b) => b.status === "submitted").length },
        { id: "storage_slip", label: t("tasks.tabs.storageSlip"), count: filteredBs.filter((b) => b.status === "approved").length },
        { id: "done", label: t("tasks.tabs.done"), count: filteredHistory.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => { setTab(id as Tab); setKind(""); }}
      cards={[
        { label: t("tasks.cards.picking"), value: String(summary?.picking ?? "â€”"), icon: Truck, onClick: () => pickCard("tasks", "picking"), active: tab === "tasks" && kind === "picking" },
        { label: t("tasks.cards.receipt"), value: String(summary?.receipt ?? "â€”"), icon: Package, onClick: () => pickCard("tasks", "receipt"), active: tab === "tasks" && kind === "receipt" },
        { label: t("tasks.cards.pickingSlip"), value: String(summary?.picking_slip ?? "â€”"), icon: ClipboardText, tone: "warning", onClick: () => pickCard("picking_slip"), active: tab === "picking_slip" },
        { label: t("tasks.cards.storageSlip"), value: String(summary?.storage_slip ?? "â€”"), icon: Warehouse, tone: "info", onClick: () => pickCard("storage_slip"), active: tab === "storage_slip" },
      ]}
      filterBar={
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label={t("tasks.filter.kind")} value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={selectClass} disabled={tab !== "tasks"}>
            <option value="">{t("tasks.filter.allKinds")}</option>
            <option value="picking">{t("tasks.kinds.picking")}</option>
            <option value="receipt">{t("tasks.kinds.receipt")}</option>
          </select>
          {refs.isSuperadmin ? (
            <select aria-label={t("tasks.filter.branch")} value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className={selectClass}>
              <option value="">{t("allBranches")}</option>
              {refs.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          ) : null}
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            {t("tasks.filter.from")}
            <input type="date" aria-label={t("tasks.filter.from")} value={from} onChange={(e) => setFrom(e.target.value)} className={selectClass} />
          </label>
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            {t("tasks.filter.to")}
            <input type="date" aria-label={t("tasks.filter.to")} value={to} onChange={(e) => setTo(e.target.value)} className={selectClass} />
          </label>
        </div>
      }
    >
      {tab === "tasks" ? (
        <DataTable columns={taskColumns} data={tasks} isLoading={query.isPending} getRowId={(row) => row.id} onRowClick={openTask} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      ) : tab === "picking_slip" ? (
        <DataTable columns={bpColumns} data={filteredBp} getRowId={(row) => row.id} onRowClick={(row) => setSelected({ kind: "bon_pengambilan", bon: row })} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      ) : tab === "storage_slip" ? (
        <DataTable columns={bsColumns} data={filteredBs} getRowId={(row) => row.id} onRowClick={(row) => navigate(`/warehouse/bon-simpan/${row.id}`)} bordered={false} labels={{ noRecordsTitle: t("tasks.empty"), noRecordsDescription: t("tasks.emptyHint") }} />
      ) : (
        <DataTable columns={historyColumns} data={filteredHistory} isLoading={history.isPending} getRowId={(row) => row.id} onRowClick={openHistory} bordered={false} labels={{ noRecordsTitle: t("tasks.history.empty"), noRecordsDescription: t("tasks.history.emptyHint") }} />
      )}
      <TaskDetailModal selection={selected} onClose={() => setSelected(null)} />
      <TaskMetaDialog task={metaTask} onClose={() => setMetaTask(null)} />
      <ReceiptFromTaskDialog poId={receivingPoId} onClose={() => setReceivingPoId(null)} />
      <PickDialog deliveryId={pickingId} onClose={() => setPickingId(null)} />
      <ApproveBonDialog bon={approvingBon} onClose={() => setApprovingBon(null)} />
      <NoteDialog
        open={rejectingBon !== null}
        title={t("tasks.reject")}
        label={t("tasks.partial.rejectReason")}
        submitLabel={t("tasks.reject")}
        required
        pending={bpAction.isPending}
        error={bpAction.error}
        onClose={() => setRejectingBon(null)}
        onSubmit={(reason) => {
          if (!rejectingBon) return;
          bpAction.mutate({ id: rejectingBon.id, action: "reject", body: reason }, {
            onSuccess: () => { setRejectingBon(null); toast.success(t("tasks.rejected")); },
          });
        }}
      />
    </PageShell>
  );
}