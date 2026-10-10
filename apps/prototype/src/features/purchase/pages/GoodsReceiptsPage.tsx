/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Purchase — Goods Receipt: Warehouse gudang tujuan mencatat terima per PO.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Package } from "@phosphor-icons/react";
import { Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useGoodsReceipts, type GoodsReceipt } from "../purchase.api";

export function GoodsReceiptsPage() {
  const { t } = useTranslation("purchase");
  const [search, setSearch] = useState("");
  const query = useGoodsReceipts({ q: search, sort: [{ field: "number", direction: "desc" }] });

  const columns = useMemo<DataTableColumn<GoodsReceipt>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "po",
        header: t("receipts.po"),
        cell: ({ row }) => <Code value={row.original.poNumber} />,
      },
      { id: "vendor", header: t("columns.vendor"), cell: ({ row }) => row.original.vendorName },
      {
        id: "receivedAt",
        header: t("receipts.receivedAt"),
        cell: ({ row }) => <DateValue value={row.original.receivedAt} />,
      },
      {
        id: "lines",
        header: t("receipts.items"),
        meta: { align: "end" },
        cell: ({ row }) => String(row.original.lines.length),
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.status,
              label: t(`receiptStatus.${row.original.status}`),
              tone: row.original.status === "all" ? "success" : "warning",
            }}
          />
        ),
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("receipts.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("receipts.search")}
      cards={[
        {
          label: t("receipts.cards.total"),
          value: String(query.data?.rows.length ?? "—"),
          icon: Package,
        },
        {
          label: t("receipts.cards.partial"),
          value: String(query.data?.rows.filter((r) => r.status === "partial").length ?? "—"),
          icon: Package,
          tone: "warning",
        },
        {
          label: t("receipts.cards.all"),
          value: String(query.data?.rows.filter((r) => r.status === "all").length ?? "—"),
          icon: Package,
          tone: "success",
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        enablePagination
        bordered={false}
        labels={{
          noRecordsTitle: t("receipts.empty"),
          noRecordsDescription: t("receipts.emptyHint"),
        }}
      />
    </PageShell>
  );
}
