/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Purchase — Purchase Order: harga dari penawaran terpilih, approval Purchasing Manager.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle, Coins, FileMagnifyingGlass, Hourglass, Package, WarningCircle } from "@phosphor-icons/react";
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
import { useHasPermission } from "@ozwals/auth";
import {
  PO_STATUSES,
  useApprovePurchaseOrder,
  usePurchaseOrders,
  usePurchaseSummary,
  type PoStatus,
  type PurchaseOrder,
} from "../purchase.api";
import { usePurchaseLabels } from "../lib";
import { GoodsReceiptDialog } from "../components/GoodsReceiptDialog";

const selectClass =
  "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function PurchaseOrdersPage() {
  const { t } = useTranslation("purchase");
  const labels = usePurchaseLabels();
  const navigate = useNavigate();
  const canApprove = useHasPermission("purchase.order.approve");
  const canReceive = useHasPermission("purchase.receipt.write");
  const [status, setStatus] = useState<"" | PoStatus>("");
  const [search, setSearch] = useState("");
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const summary = usePurchaseSummary().data;
  const query = usePurchaseOrders({
    q: search,
    filter: { status },
    sort: [{ field: "number", direction: "desc" }],
  });
  const approve = useApprovePurchaseOrder();

  const columns = useMemo<DataTableColumn<PurchaseOrder>[]>(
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
        id: "destination",
        header: t("columns.destination"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => row.original.destinationLabel,
      },
      {
        id: "total",
        header: t("columns.total"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.total} weight="medium" />,
      },
      {
        id: "expected",
        header: t("columns.expected"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <DateValue value={row.original.expectedDate} />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.po(row.original.status)} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const o = row.original;
          if (canApprove && o.status === "waiting_approval") {
            return (
              <Button
                size="sm"
                disabled={approve.isPending}
                onClick={() =>
                  approve.mutate(o.id, {
                    onSuccess: () => toast.success(t("orders.approved")),
                  })
                }
              >
                <CheckCircle /> {t("orders.approve")}
              </Button>
            );
          }
          // Warehouse gudang tujuan mencatat penerimaan per PO.
          if (canReceive && (o.status === "sent" || o.status === "partial" || o.status === "approved")) {
            return (
              <Button size="sm" variant="outline" onClick={() => setReceiving(o)}>
                <Package /> {t("receipts.receive")}
              </Button>
            );
          }
          return null;
        },
      },
    ],
    [t, labels, canApprove, canReceive, approve],
  );

  return (
    <PageShell
      title={t("orders.title")}
      action={
        <Button size="sm" variant="outline" onClick={() => navigate("/purchase/quotes")}>
          <FileMagnifyingGlass /> {t("terminal.title")}
        </Button>
      }
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("orders.search")}
      cards={[
        {
          label: t("cards.pendingApproval"),
          value: String(summary?.pendingApproval ?? "—"),
          icon: Hourglass,
          tone: "warning",
          onClick: () => setStatus("waiting_approval"),
        },
        {
          label: t("cards.openPo"),
          value: String(summary?.openPo ?? "—"),
          icon: Coins,
          tone: "info",
          onClick: () => setStatus(""),
        },
        {
          label: t("cards.overdue"),
          value: String(summary?.overdue ?? "—"),
          icon: WarningCircle,
          tone: summary?.overdue ? "danger" : "neutral",
        },
        {
          label: t("cards.openRequests"),
          value: String(summary?.openRequests ?? "—"),
          icon: Hourglass,
          onClick: () => navigate("/purchase/requests"),
        },
      ]}
      filterBar={
        <select
          aria-label={t("columns.status")}
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | PoStatus)}
          className={selectClass}
        >
          <option value="">{t("filter.allStatuses")}</option>
          {PO_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`poStatus.${s}`)}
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
        onRowClick={(row) => navigate(`/purchase/orders/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("orders.empty"), noRecordsDescription: t("orders.emptyHint") }}
      />
      <GoodsReceiptDialog po={receiving} onClose={() => setReceiving(null)} />
    </PageShell>
  );
}
