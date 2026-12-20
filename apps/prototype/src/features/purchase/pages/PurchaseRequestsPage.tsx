/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Purchase — Purchase Request dari PPIC, cabang, atau manual.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ClipboardText, FileMagnifyingGlass, Hourglass, ShoppingCart, WarningCircle } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  PageShell,
  Status,
  Tags,
  type DataTableColumn,
} from "@ozwals/ui";
import {
  REQUEST_STATUSES,
  usePurchaseRequests,
  usePurchaseSummary,
  type PurchaseRequest,
  type RequestStatus,
} from "../purchase.api";
import { usePurchaseLabels } from "../lib";

const selectClass =
  "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function PurchaseRequestsPage() {
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const labels = usePurchaseLabels();
  const [status, setStatus] = useState<"" | RequestStatus>("");
  const [search, setSearch] = useState("");
  const summary = usePurchaseSummary().data;
  const query = usePurchaseRequests({
    q: search,
    filter: { status },
    sort: [{ field: "number", direction: "asc" }],
  });

  const columns = useMemo<DataTableColumn<PurchaseRequest>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "origin",
        header: t("columns.origin"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.originLabel}</span>
            <span className="text-xs text-muted-foreground">
              {t(`origin.${row.original.origin}`)}
            </span>
          </div>
        ),
      },
      {
        id: "destination",
        header: t("columns.destination"),
        cell: ({ row }) => row.original.destinationLabel,
      },
      {
        id: "neededBy",
        header: t("columns.neededBy"),
        cell: ({ row }) => <DateValue value={row.original.neededBy} />,
      },
      {
        id: "lines",
        header: t("columns.items"),
        meta: { align: "end" },
        cell: ({ row }) => String(row.original.lines.length),
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.request(row.original.status)} />,
      },
      {
        id: "quotes",
        header: t("columns.quotes"),
        cell: ({ row }) => <Tags values={row.original.quotes.map((q) => q.vendorName)} />,
      },
    ],
    [t, labels],
  );

  return (
    <PageShell
      title={t("requests.title")}
      action={
        <Button size="sm" variant="outline" onClick={() => navigate("/purchase/quotes")}>
          <FileMagnifyingGlass /> {t("terminal.title")}
        </Button>
      }
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("requests.search")}
      cards={[
        {
          label: t("cards.openRequests"),
          value: String(summary?.openRequests ?? "—"),
          icon: ClipboardText,
          onClick: () => setStatus(""),
          active: status === "",
        },
        {
          label: t("cards.pendingApproval"),
          value: String(summary?.pendingApproval ?? "—"),
          icon: Hourglass,
          tone: "warning",
          onClick: () => navigate("/purchase/orders"),
        },
        {
          label: t("cards.openPo"),
          value: String(summary?.openPo ?? "—"),
          icon: ShoppingCart,
          tone: "info",
          onClick: () => navigate("/purchase/orders"),
        },
        {
          label: t("cards.overdue"),
          value: String(summary?.overdue ?? "—"),
          icon: WarningCircle,
          tone: summary?.overdue ? "danger" : "neutral",
          onClick: () => navigate("/purchase/orders"),
        },
      ]}
      filterBar={
        <select
          aria-label={t("columns.status")}
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | RequestStatus)}
          className={selectClass}
        >
          <option value="">{t("filter.allStatuses")}</option>
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`requestStatus.${s}`)}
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
        onRowClick={(row) => navigate(`/purchase/requests/${row.id}`)}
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
