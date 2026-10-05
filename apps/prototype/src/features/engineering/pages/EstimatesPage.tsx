/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Antrean estimasi HPP. Permintaan bisa dari Sales atau dibuat Engineering sendiri.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Calculator, CheckCircle, ClipboardText, Plus, Timer } from "@phosphor-icons/react";
import { Code, DataTable, DateValue, Money, PageShell, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { ESTIMATE_STATUSES, useEstimates, useEstimateSummary, type PriceRequest, type PriceRequestStatus } from "../engineering.api";
import { useEstimateLabels, useEngineeringRole } from "../lib";
import { useCustomers } from "@/features/sales/lib";
import { PriceRequestFormModal } from "@/features/sales/components/PriceRequestFormModal";

type Tab = "all" | PriceRequestStatus;

export function EstimatesPage() {
  const { t } = useTranslation("engineering");
  const navigate = useNavigate();
  const labels = useEstimateLabels();
  const role = useEngineeringRole();
  const customers = useCustomers();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const summary = useEstimateSummary().data;
  const query = useEstimates({ q: search, filter: { status: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });

  const columns = useMemo<DataTableColumn<PriceRequest>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "title",
        header: t("columns.item"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.title}</span>
            <span className="text-xs text-muted-foreground">{customers.nameOf(row.original.customerId)}</span>
          </div>
        ),
      },
      { id: "qty", header: t("columns.qty"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
      { id: "hpp", header: t("columns.hpp"), meta: { align: "end" }, cell: ({ row }) => (row.original.estimate ? <Money value={row.original.estimate.hpp} /> : <span className="text-muted-foreground">—</span>) },
      { id: "hppUnit", header: t("columns.hppPerUnit"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => (row.original.estimate ? <Money value={row.original.estimate.hppPerUnit} /> : <span className="text-muted-foreground">—</span>) },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={labels.status(row.original.status)} /> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.createdAt} /> },
    ],
    [t, customers, labels],
  );

  return (
    <PageShell
      title={t("title")}
      action={
        role.canWrite ? (
          <button type="button" onClick={() => setCreating(true)} className="inline-flex h-[var(--control-h-sm)] items-center gap-1.5 rounded-[var(--radius-button)] bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus />
            {t("new")}
          </button>
        ) : undefined
      }
      cards={[
        { label: t("cards.requested"), value: String(summary?.requested ?? "—"), icon: ClipboardText, onClick: () => setTab("requested"), active: tab === "requested" },
        { label: t("cards.onProcess"), value: String(summary?.onProcess ?? "—"), icon: Calculator, tone: "warning", onClick: () => setTab("on_process"), active: tab === "on_process" },
        { label: t("cards.waitingApproval"), value: String(summary?.waitingApproval ?? "—"), icon: Timer, tone: "warning", onClick: () => setTab("waiting_approval"), active: tab === "waiting_approval" },
        { label: t("cards.estimated"), value: String(summary?.estimated ?? "—"), icon: CheckCircle, tone: "success", onClick: () => setTab("estimated"), active: tab === "estimated" },
      ]}
      tabs={[{ id: "all", label: t("tabs.all") }, ...ESTIMATE_STATUSES.map((sx) => ({ id: sx, label: t(`status.${sx}`) }))]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("search")}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/engineering/estimates/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("empty.title"), noRecordsDescription: t("empty.description") }}
      />
      {role.canWrite ? <PriceRequestFormModal open={creating} onClose={() => setCreating(false)} /> : null}
    </PageShell>
  );
}
