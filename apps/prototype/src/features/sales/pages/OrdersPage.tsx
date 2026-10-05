/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { CheckCircle, Coins, Hourglass, Truck } from "@phosphor-icons/react";
import { Code, DataTable, DateValue, Money, PageShell, ProgressCell, Status, type DataTableColumn } from "@ozwals/ui";
import { ORDER_STATUSES, useOrders, useOrderSummary, type OrderStatus, type SalesOrder } from "../orders.api";
import type { QuotationKind } from "../sales.api";
import { deliveryProgress, useCustomers, useOrderLabels } from "../lib";

const selectClass = "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function OrdersPage() {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const labels = useOrderLabels();
  const customers = useCustomers();
  const [kind, setKind] = useState<QuotationKind>("customer");
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const [search, setSearch] = useState("");
  const summary = useOrderSummary().data;
  const query = useOrders({ q: search, filter: { kind, status }, sort: [{ field: "createdAt", direction: "desc" }] });

  const columns = useMemo<DataTableColumn<SalesOrder>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => (
          <div className="flex flex-col gap-1">
            <Code value={row.original.number} />
            <span className="text-xs text-muted-foreground">{row.original.quotationNumber ?? (row.original.replacementOf ? t("order.replacementOf", { number: row.original.replacementOf }) : "")}</span>
          </div>
        ),
      },
      {
        id: "customer",
        header: t("columns.customer"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{customers.nameOf(row.original.customerId)}</span>
            <span className="text-xs text-muted-foreground">{t("order.poRef", { po: row.original.po.number })}</span>
          </div>
        ),
      },
      { id: "total", header: t("columns.total"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.totals.total} weight="medium" /> },
      { id: "progress", header: t("order.columns.progress"), meta: { hideBelow: "md" }, cell: ({ row }) => {
        const p = deliveryProgress(row.original);
        return <ProgressCell value={p.received} total={p.ordered} />;
      } },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={labels.order(row.original.displayStatus)} /> },
      { id: "sales", header: t("columns.sales"), meta: { hideBelow: "lg" }, cell: ({ row }) => <span className="text-sm">{row.original.salesName}</span> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.date} /> },
    ],
    [t, customers, labels],
  );

  return (
    <PageShell
      title={t("order.title")}
      cards={[
        { label: t("order.cards.open"), value: String(summary?.open ?? "—"), icon: Hourglass, tone: "warning", onClick: () => setStatus(status === "open" ? "" : "open"), active: status === "open" },
        { label: t("order.cards.toDeliver"), value: String(summary?.toDeliver ?? "—"), icon: Truck, tone: "info", onClick: () => setStatus(status === "confirmed" ? "" : "confirmed"), active: status === "confirmed" },
        { label: t("order.cards.partial"), value: String(summary?.partial ?? "—"), icon: CheckCircle, tone: "info", onClick: () => setStatus(status === "partially_delivered" ? "" : "partially_delivered"), active: status === "partially_delivered" },
        { label: t("order.cards.monthValue"), value: summary ? <Money value={summary.monthValue} /> : "—", icon: Coins, tone: "success" },
      ]}
      tabs={[
        { id: "customer", label: t("kind.customer") },
        { id: "engineering", label: t("kind.engineering") },
      ]}
      activeTab={kind}
      onTabChange={(id) => setKind(id as QuotationKind)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("order.search")}
      filterBar={
        <select aria-label={t("columns.status")} value={status} onChange={(e) => setStatus(e.target.value as "" | OrderStatus)} className={selectClass}>
          <option value="">{t("filter.allStatuses")}</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`order.status.${s}`)}
            </option>
          ))}
        </select>
      }
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/sales/orders/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("order.empty"), noRecordsDescription: t("order.emptyHint") }}
      />
    </PageShell>
  );
}
