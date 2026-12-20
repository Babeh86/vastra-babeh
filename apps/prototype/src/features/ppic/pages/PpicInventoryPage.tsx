/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * PPIC — Inventory Control: bahan baku & barang jadi di gudang Jakarta.
 * Stok, tercadang, tersedia, dan batas minimum per part; terhubung ke buku stok gudang.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Package, SquaresFour, WarningCircle } from "@phosphor-icons/react";
import { Code, DataTable, Money, PageShell, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { useGoods, type GoodsRow } from "../ppic.api";

type Tab = "raw" | "finished";
type Filter = "all" | "below";

export function PpicInventoryPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("raw");
  const [filter, setFilter] = useState<Filter>("all");
  const query = useGoods();
  const data = query.data;

  const rows = useMemo(() => {
    const list = tab === "raw" ? data?.raw ?? [] : data?.finished ?? [];
    return filter === "below" ? list.filter((r) => r.belowMin) : list;
  }, [data, tab, filter]);

  const columns = useMemo<DataTableColumn<GoodsRow>[]>(
    () => [
      {
        id: "name",
        header: t("goods.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <Code value={row.original.code} />
          </div>
        ),
      },
      { id: "onHand", header: t("goods.onHand"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} uom={row.original.uom} /> },
      { id: "reserved", header: t("goods.reserved"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => (Number(row.original.reserved) > 0 ? <Qty value={row.original.reserved} uom={row.original.uom} /> : <span className="text-muted-foreground">—</span>) },
      { id: "available", header: t("goods.available"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.available} uom={row.original.uom} weight="medium" /> },
      { id: "min", header: t("goods.min"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Qty value={row.original.minQty} uom={row.original.uom} /> },
      { id: "value", header: t("goods.value"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Money value={row.original.avgPrice} /> },
      {
        id: "state",
        header: t("goods.state"),
        cell: ({ row }) =>
          row.original.belowMin ? (
            <Status status={{ id: "below", label: t("goods.belowMin"), tone: "danger" }} />
          ) : (
            <Status status={{ id: "ok", label: t("goods.ok"), tone: "success" }} />
          ),
      },
    ],
    [t],
  );

  const raw = data?.raw ?? [];
  const finished = data?.finished ?? [];

  return (
    <PageShell
      title={t("goods.title")}
      cards={[
        { label: t("goods.cards.raw"), value: String(raw.length), icon: SquaresFour, tone: "info", onClick: () => setTab("raw"), active: tab === "raw" },
        { label: t("goods.cards.finished"), value: String(finished.length), icon: Package, tone: "success", onClick: () => setTab("finished"), active: tab === "finished" },
        { label: t("goods.cards.belowMin"), value: String(data?.summary.rawBelowMin ?? "—"), icon: WarningCircle, tone: (data?.summary.rawBelowMin ?? 0) > 0 ? "danger" : "neutral", onClick: () => setFilter(filter === "below" ? "all" : "below"), active: filter === "below" },
        { label: t("goods.cards.openPo"), value: String(data?.summary.rawOpenOrders ?? "—"), icon: SquaresFour, onClick: () => navigate("/purchase/orders") },
      ]}
      tabs={[
        { id: "raw", label: t("goods.tabs.raw"), count: raw.length },
        { id: "finished", label: t("goods.tabs.finished"), count: finished.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      filterBar={
        <button type="button" onClick={() => setFilter(filter === "below" ? "all" : "below")} className={`h-[var(--control-h-sm)] rounded-[var(--radius-input)] border px-3 text-sm ${filter === "below" ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface"}`}>
          {filter === "below" ? t("goods.showAll") : t("goods.showBelow")}
        </button>
      }
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.partId}
        onRowClick={(row) => navigate(`/inventory/${row.partId}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("goods.empty"), noRecordsDescription: t("goods.emptyHint") }}
      />
    </PageShell>
  );
}
