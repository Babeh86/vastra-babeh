/**
 * @floorplan P-02
 * @reference /design/floorplans/list-report
 *
 * Daftar work order: tabel atau kanban per tahap. Di kanban, kartu hanya bisa
 * digeser satu tahap maju — dan server tetap yang memutuskan (kitting belum
 * lengkap ditolak dengan pesan).
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarBlank, Factory, Kanban, Table, Warning } from "@phosphor-icons/react";
import { Button, Code, DataTable, KanbanBoard, PageShell, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { WO_STATUSES, type WorkOrderSummary } from "../mfg.api";
import { useSetStatus, useWorkOrders } from "../mfg.queries";
import { daysLeft, errorText, fmtDate, nextStatus, PriorityBadge, WoStatusBadge } from "../mfg.format";

function Progress({ wo }: { wo: WorkOrderSummary }) {
  const pct = Math.round((wo.qtyDone / wo.qty) * 100);
  return (
    <div className="w-28">
      <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>
          {wo.qtyDone}/{wo.qty} {wo.uom}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Due({ iso, done }: { iso: string; done?: boolean }) {
  const { t } = useTranslation("mfg");
  const d = daysLeft(iso);
  const late = !done && d < 0;
  return (
    <span className={late ? "font-medium text-danger" : d <= 2 && !done ? "text-warning-foreground" : "text-muted-foreground"}>
      {fmtDate(iso)}
      {late ? ` ${t("late", { days: -d })}` : ""}
    </span>
  );
}

export function WorkOrdersPage() {
  const { t } = useTranslation("mfg");
  const navigate = useNavigate();
  const [view, setView] = useState<"table" | "kanban">("kanban");
  const [search, setSearch] = useState("");
  const list = useWorkOrders({ q: search });
  const setStatus = useSetStatus();
  const canWrite = useHasPermission("mfg.workorder.write");
  const rows = useMemo(() => list.data ?? [], [list.data]);

  const late = rows.filter((w) => w.status !== "done" && daysLeft(w.dueDate) < 0).length;
  const running = rows.filter((w) => w.status === "in_progress").length;

  const columns = useMemo<DataTableColumn<WorkOrderSummary>[]>(
    () => [
      { id: "number", header: t("wo.columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "product",
        header: t("wo.columns.product"),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.productName}</p>
            <p className="text-xs text-muted-foreground">
              {t(`type.${row.original.type}`)}
              {row.original.customer ? ` · ${row.original.customer}` : ""}
            </p>
          </div>
        ),
      },
      { id: "progress", header: t("wo.columns.progress"), cell: ({ row }) => <Progress wo={row.original} /> },
      { id: "due", header: t("wo.columns.due"), meta: { hideBelow: "sm" }, cell: ({ row }) => <Due iso={row.original.dueDate} done={row.original.status === "done"} /> },
      {
        id: "status",
        header: t("wo.columns.status"),
        cell: ({ row }) => (
          <div className="flex gap-1">
            <WoStatusBadge status={row.original.status} />
            <PriorityBadge priority={row.original.priority} />
          </div>
        ),
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("wo.title")}
      action={
        <div className="flex rounded-[var(--radius-button)] border border-border p-0.5">
          <Button size="sm" variant={view === "kanban" ? "secondary" : "ghost"} onClick={() => setView("kanban")}>
            <Kanban /> {t("wo.kanban")}
          </Button>
          <Button size="sm" variant={view === "table" ? "secondary" : "ghost"} onClick={() => setView("table")}>
            <Table /> {t("wo.table")}
          </Button>
        </div>
      }
      cards={[
        { label: t("wo.cards.active"), value: String(rows.filter((w) => w.status !== "done").length), icon: Factory },
        { label: t("wo.cards.running"), value: String(running), icon: CalendarBlank, tone: "info" },
        { label: t("wo.cards.late"), value: String(late), icon: Warning, tone: late ? "danger" : "neutral" },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
    >
      {view === "table" ? (
        <DataTable
          columns={columns}
          data={rows}
          isLoading={list.isPending}
          isError={list.isError}
          getRowId={(r) => r.id}
          onRowClick={(r) => navigate(`/manufacturing/work-orders/${r.id}`)}
          bordered={false}
          enablePagination
        />
      ) : (
        <KanbanBoard
          className="p-3"
          columns={WO_STATUSES.map((s) => ({ ...s, label: t(`status.${s.id}`), wipLimit: s.id === "in_progress" ? 3 : undefined }))}
          items={rows.map((r) => ({ ...r, columnId: r.status }))}
          canMove={(wo, to) => canWrite && nextStatus(wo.status) === to}
          onMove={
            canWrite
              ? (id, to) =>
                  setStatus.mutate(
                    { id, status: to as WorkOrderSummary["status"] },
                    { onError: (e) => toast.error(errorText(e, t("error"))), onSuccess: (wo) => toast.success(t("wo.moved", { number: wo.number, status: t(`status.${wo.status}`) })) },
                  )
              : undefined
          }
          onCardClick={(wo) => navigate(`/manufacturing/work-orders/${wo.id}`)}
          renderCard={(wo) => (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{wo.number}</span>
                <PriorityBadge priority={wo.priority} />
              </div>
              <p className="font-medium leading-snug">{wo.productName}</p>
              {wo.customer ? <p className="text-xs text-muted-foreground">{wo.customer}</p> : null}
              <div className="flex items-end justify-between gap-2">
                <Progress wo={wo} />
                <span className="text-xs">
                  <Due iso={wo.dueDate} done={wo.status === "done"} />
                </span>
              </div>
            </div>
          )}
        />
      )}
    </PageShell>
  );
}
