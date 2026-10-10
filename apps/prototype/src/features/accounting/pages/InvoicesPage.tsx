/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Accounting — AR: invoice customer dari Surat Jalan yang diterima.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bank, Coins, WarningCircle } from "@phosphor-icons/react";
import {
  Badge,
  Code,
  DataTable,
  DateValue,
  Money,
  PageShell,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import {
  INVOICE_STATUSES,
  useAccountingSummary,
  useInvoices,
  type Invoice,
  type InvoiceStatus,
} from "../accounting.api";
import { useAccountingLabels } from "../lib";

const selectClass =
  "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function InvoicesPage() {
  const { t } = useTranslation("accounting");
  const labels = useAccountingLabels();
  const [status, setStatus] = useState<"" | InvoiceStatus>("");
  const [search, setSearch] = useState("");
  const summary = useAccountingSummary().data;
  const query = useInvoices({
    q: search,
    filter: { status },
    sort: [{ field: "issueDate", direction: "desc" }],
  });

  const columns = useMemo<DataTableColumn<Invoice>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Code value={row.original.number} />
            {row.original.kind === "down_payment" ? (
              <Badge variant="info">{t("invoice.dp")}</Badge>
            ) : null}
          </div>
        ),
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
      {
        id: "branch",
        header: t("columns.branch"),
        meta: { hideBelow: "lg" },
        cell: ({ row }) => row.original.branchName,
      },
      {
        id: "due",
        header: t("columns.due"),
        cell: ({ row }) => <DateValue value={row.original.dueDate} />,
      },
      {
        id: "total",
        header: t("columns.total"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.total} />,
      },
      {
        id: "outstanding",
        header: t("columns.outstanding"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.outstanding} weight="medium" />,
      },
      {
        id: "aging",
        header: t("columns.aging"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => labels.aging(row.original.agingBucket),
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.invoice(row.original.status)} />,
      },
    ],
    [t, labels],
  );

  return (
    <PageShell
      title={t("ar.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("ar.search")}
      cards={[
        {
          label: t("cards.arTotal"),
          value: summary ? <Money value={summary.arTotal} /> : "—",
          icon: Coins,
          tone: "info",
        },
        {
          label: t("cards.overdueAr"),
          value: String(summary?.overdueAr ?? "—"),
          icon: WarningCircle,
          tone: summary?.overdueAr ? "danger" : "neutral",
          onClick: () => setStatus("overdue"),
        },
        {
          label: t("cards.cashIn"),
          value: summary ? <Money value={summary.paidThisMonthAr} /> : "—",
          icon: Bank,
          tone: "success",
        },
      ]}
      filterBar={
        <select
          aria-label={t("columns.status")}
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | InvoiceStatus)}
          className={selectClass}
        >
          <option value="">{t("filter.allStatuses")}</option>
          {INVOICE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`invoiceStatus.${s}`)}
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
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("ar.empty"), noRecordsDescription: t("ar.emptyHint") }}
      />
    </PageShell>
  );
}
