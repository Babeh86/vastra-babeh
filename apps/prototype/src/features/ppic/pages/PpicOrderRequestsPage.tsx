/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * PPIC — Order Request: antrean SO jalur Engineering yang masuk ke pabrik.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ClipboardText, Factory, Hourglass, WarningCircle } from "@phosphor-icons/react";
import {
  Code,
  DataTable,
  DateValue,
  PageShell,
  Qty,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import {
  ORDER_REQUEST_STATUSES,
  useOrderRequests,
  usePpicSummary,
  type OrderRequest,
  type OrderRequestStatus,
} from "../ppic.api";
import { usePpicLabels } from "../lib";

type Tab = "all" | OrderRequestStatus;

export function PpicOrderRequestsPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const labels = usePpicLabels();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [overdue, setOverdue] = useState(false);
  const summary = usePpicSummary().data;
  const query = useOrderRequests({
    q: search,
    filter: { status: tab === "all" ? "" : tab, overdue: overdue ? "1" : "" },
    sort: [{ field: "number", direction: "asc" }],
  });
  const totalCount = summary ? Object.values(summary.requestStatusCounts).reduce((a, b) => a + b, 0) : undefined;

  const columns = useMemo<DataTableColumn<OrderRequest>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "customer",
        header: t("columns.customer"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.customerName}</span>
            <span className="text-xs text-muted-foreground">{row.original.soNumber}</span>
          </div>
        ),
      },
      { id: "product", header: t("columns.product"), cell: ({ row }) => row.original.productName },
      {
        id: "qty",
        header: t("columns.qty"),
        meta: { align: "end" },
        cell: ({ row }) => <Qty value={row.original.qty} />,
      },
      {
        id: "due",
        header: t("columns.due"),
        cell: ({ row }) => <DateValue value={row.original.dueDate} />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.request(row.original.status)} />,
      },
      {
        id: "shortage",
        header: t("columns.shortage"),
        meta: { align: "end" },
        cell: ({ row }) =>
          row.original.shortageCount > 0 ? (
            <span className="font-medium text-danger">{row.original.shortageCount}</span>
          ) : (
            <span className="text-muted-foreground">0</span>
          ),
      },
    ],
    [t, labels],
  );

  return (
    <PageShell
      title={t("requests.title")}
      cards={[
        {
          label: t("cards.open"),
          value: summary?.openRequests ?? "—",
          icon: ClipboardText,
          onClick: () => setTab("all"),
          active: tab === "all",
        },
        {
          label: t("cards.bomPending"),
          value: summary?.bomPending ?? "—",
          icon: Hourglass,
          tone: "warning",
          onClick: () => setTab("bom"),
          active: tab === "bom",
        },
        {
          label: t("cards.shortages"),
          value: summary?.mrpShortages ?? "—",
          icon: WarningCircle,
          tone: "danger",
          onClick: () => navigate("/ppic/purchase-needs"),
        },
        {
          label: t("cards.overdue"),
          value: summary?.overdue ?? "—",
          icon: Factory,
          tone: summary?.overdue ? "danger" : "neutral",
          onClick: () => setOverdue((v) => !v),
          active: overdue,
        },
      ]}
      tabs={[{ id: "all", label: t("tabs.all"), count: totalCount }, ...ORDER_REQUEST_STATUSES.map((s) => ({ id: s, label: t(`requestStatus.${s}`), count: summary?.requestStatusCounts[s] }))]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("requests.search")}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/ppic/order-requests/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{
          noRecordsTitle: t("requests.empty"),
          noRecordsDescription: t("requests.emptyHint"),
        }}
      />
    </PageShell>
  );
}
