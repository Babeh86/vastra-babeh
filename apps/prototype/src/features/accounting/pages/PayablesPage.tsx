/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Accounting — AP: tagihan vendor dari PO yang ditutup. AP selalu milik pusat.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { CheckCircle, Coins, WarningCircle } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  Money,
  PageShell,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import { useAccountingSummary, usePayables, type Payable } from "../accounting.api";
import { useAccountingLabels } from "../lib";
import { PostInvoiceDialog } from "../components/PostInvoiceDialog";

export function PayablesPage() {
  const { t } = useTranslation("accounting");
  const navigate = useNavigate();
  const labels = useAccountingLabels();
  const [search, setSearch] = useState("");
  const [posting, setPosting] = useState<Payable | null>(null);
  const summary = useAccountingSummary().data;
  const query = usePayables({ q: search, sort: [{ field: "dueDate", direction: "asc" }] });

  const columns = useMemo<DataTableColumn<Payable>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "vendor",
        header: t("columns.vendor"),
        cell: ({ row }) => <span className="font-medium">{row.original.vendorName}</span>,
      },
      {
        id: "po",
        header: t("columns.po"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <Code value={row.original.poNumber} />,
      },
      {
        id: "due",
        header: t("columns.due"),
        cell: ({ row }) => (row.original.dueDate ? <DateValue value={row.original.dueDate} /> : "—"),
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
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.payable(row.original.status)} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          row.original.status === "awaiting_invoice" ? (
            <Button
              size="sm"
              variant="outline"
              onClick={(event) => {
                event.stopPropagation();
                setPosting(row.original);
              }}
            >
              <CheckCircle /> {t("ap.postInvoice")}
            </Button>
          ) : null,
      },
    ],
    [t, labels],
  );

  return (
    <PageShell
      title={t("ap.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("ap.search")}
      cards={[
        {
          label: t("cards.apTotal"),
          value: summary ? <Money value={summary.apTotal} /> : "—",
          icon: Coins,
          tone: "warning",
        },
        {
          label: t("cards.overdueAp"),
          value: String(summary?.overdueAp ?? "—"),
          icon: WarningCircle,
          tone: summary?.overdueAp ? "danger" : "neutral",
        },
        {
          label: t("cards.cashOut"),
          value: summary ? <Money value={summary.paidThisMonthAp} /> : "—",
          icon: Coins,
          tone: "info",
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/accounting/payables/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("ap.empty"), noRecordsDescription: t("ap.emptyHint") }}
      />
      <PostInvoiceDialog payable={posting} onClose={() => setPosting(null)} />
    </PageShell>
  );
}
