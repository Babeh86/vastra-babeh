/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Warehouse — Penerimaan Barang (012): PO terkirim ke cabang gudang ini dan GR yang dicatatnya.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Package, Truck } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { usePurchaseOrders, useGoodsReceipts, type GoodsReceipt, type PurchaseOrder } from "@/features/purchase/purchase.api";
import { GoodsReceiptDialog } from "../components/GoodsReceiptDialog";

type Tab = "open" | "receipts";

export function WarehouseReceiptsPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const canWrite = useHasPermission("warehouse.receipt.write");
  const [tab, setTab] = useState<Tab>("open");
  const [search, setSearch] = useState("");
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);

  // Backend membatasi PO ke cabang gudang pengguna (mock: filter destinationBranchId).
  const openPos = usePurchaseOrders({
    q: search,
    sort: [{ field: "number", direction: "desc" }],
  });
  const openList = (openPos.data?.rows ?? []).filter((po) => po.status === "sent" || po.status === "partial");
  const receipts = useGoodsReceipts({ q: search, sort: [{ field: "number", direction: "desc" }] });

  const openColumns = useMemo<DataTableColumn<PurchaseOrder>[]>(
    () => [
      { id: "number", header: t("receipts.colPo"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "vendor", header: t("receipts.colVendor"), cell: ({ row }) => <span className="font-medium">{row.original.vendorName}</span> },
      { id: "expected", header: t("receipts.colExpected"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.expectedDate} /> },
      { id: "status", header: t("receipts.colStatus"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`receipts.poStatus.${row.original.status}`), tone: row.original.status === "partial" ? "warning" : "info" }} /> },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canWrite ? (
            <Button
              size="sm"
              variant="outline"
              onClick={(event) => {
                event.stopPropagation();
                setReceiving(row.original);
              }}
            >
              <Package /> {t("receipts.record")}
            </Button>
          ) : null,
      },
    ],
    [t, canWrite],
  );

  const receiptColumns = useMemo<DataTableColumn<GoodsReceipt>[]>(
    () => [
      { id: "number", header: t("receipts.colNumber"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "po", header: t("receipts.colPo"), cell: ({ row }) => <Code value={row.original.poNumber} /> },
      { id: "vendor", header: t("receipts.colVendor"), cell: ({ row }) => row.original.vendorName },
      { id: "receivedAt", header: t("receipts.colReceivedAt"), cell: ({ row }) => <DateValue value={row.original.receivedAt} /> },
      {
        id: "condition",
        header: t("receipts.colCondition"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.condition,
              label: t(`receipts.condition.${row.original.condition}`),
              tone: row.original.condition === "complete" ? "success" : row.original.condition === "reject" ? "danger" : "warning",
            }}
          />
        ),
      },
      {
        id: "status",
        header: t("receipts.colStatus"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.status,
              label: t(`receipts.grStatus.${row.original.status}`),
              tone: row.original.status === "approved" ? "success" : row.original.status === "replacement" ? "danger" : "warning",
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
      tabs={[
        { id: "open", label: t("receipts.tabs.open"), count: openList.length },
        { id: "receipts", label: t("receipts.tabs.receipts"), count: receipts.data?.rows.length ?? 0 },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      cards={[{ label: t("receipts.cards.open"), value: String(openList.length), icon: Truck, tone: "info" }]}
    >
      {tab === "open" ? (
        <DataTable
          columns={openColumns}
          data={openList}
          getRowId={(row) => row.id}
          // Klik PO = langsung catat penerimaan untuk PO itu (aksi utama tab ini).
          onRowClick={(row) => canWrite && setReceiving(row)}
          bordered={false}
          labels={{ noRecordsTitle: t("receipts.emptyOpen"), noRecordsDescription: t("receipts.emptyOpenHint") }}
        />
      ) : (
        <DataTable
          columns={receiptColumns}
          data={receipts.data?.rows ?? []}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(`/purchase/receipts/${row.id}`)}
          bordered={false}
          labels={{ noRecordsTitle: t("receipts.emptyReceipts"), noRecordsDescription: t("receipts.emptyReceiptsHint") }}
        />
      )}
      <GoodsReceiptDialog po={receiving} onClose={() => setReceiving(null)} />
    </PageShell>
  );
}
