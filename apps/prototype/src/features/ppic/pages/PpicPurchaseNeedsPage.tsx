/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * PPIC — Permintaan pembelian: kekurangan material WO + stok di bawah minimum.
 * Centang baris lalu ajukan satu Purchase Request ke Purchasing.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ShoppingCart } from "@phosphor-icons/react";
import { Badge, Button, Code, DataTable, Money, PageShell, Qty, type DataTableColumn } from "@ozwals/ui";
import { useMaterialNeeds, type MaterialNeed } from "../ppic.api";
import { PurchaseRequestDialog } from "../components/PurchaseRequestDialog";
import { usePurchaseRequests } from "@/features/purchase/purchase.api";

type Filter = "all" | "wo" | "min";

export function PpicPurchaseNeedsPage() {
  const { t } = useTranslation("ppic");
  const query = useMaterialNeeds();
  const [preview, setPreview] = useState(false);
  const openRequests = usePurchaseRequests({ filter: { status: "waiting" }, pageSize: 100 }).data?.rows ?? [];
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const rows = useMemo(() => {
    const list = query.data ?? [];
    if (filter === "wo") return list.filter((n) => Number(n.woShortage) > 0);
    if (filter === "min") return list.filter((n) => Number(n.belowMin) > 0);
    return list;
  }, [query.data, filter]);

  const chosen = useMemo(() => (query.data ?? []).filter((n) => selected.has(n.partId)), [query.data, selected]);

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectAll = () => setSelected(new Set(rows.map((r) => r.partId)));

  const columns = useMemo<DataTableColumn<MaterialNeed>[]>(
    () => [
      {
        id: "select",
        header: "",
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={row.original.partName}
            checked={selected.has(row.original.partId)}
            onChange={(e) => {
              e.stopPropagation();
              toggle(row.original.partId);
            }}
          />
        ),
      },
      {
        id: "part",
        header: t("goods.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.partName}</span>
            <Code value={row.original.partCode} />
          </div>
        ),
      },
      { id: "onHand", header: t("goods.onHand"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => <Qty value={row.original.onHand} uom={row.original.uom} /> },
      { id: "min", header: t("goods.min"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Qty value={row.original.minQty} uom={row.original.uom} /> },
      {
        id: "reason",
        header: t("needs.reason"),
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {Number(row.original.woShortage) > 0 ? <Badge variant="warning">{t("needs.fromWo", { qty: row.original.woShortage })}</Badge> : null}
            {Number(row.original.belowMin) > 0 ? <Badge variant="danger">{t("needs.belowMin", { qty: row.original.belowMin })}</Badge> : null}
          </div>
        ),
      },
      { id: "suggested", header: t("needs.suggested"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.suggested} uom={row.original.uom} weight="medium" /> },
      { id: "price", header: t("goods.value"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Money value={row.original.lastBuyPrice} /> },
    ],
    [t, selected],
  );

  const total = rows.filter((r) => selected.has(r.partId)).reduce((n, r) => n + Number(r.lastBuyPrice) * Number(r.suggested), 0);

  return (
    <PageShell
      title={t("needs.title")}
      action={
        <Button size="sm" disabled={!selected.size} onClick={() => setPreview(true)}>
          <ShoppingCart /> {t("needs.review", { count: selected.size })}
        </Button>
      }
      cards={[
        { label: t("needs.cards.total"), value: String(query.data?.length ?? "—"), icon: ShoppingCart, onClick: () => setFilter("all"), active: filter === "all" },
        { label: t("needs.cards.fromWo"), value: String(query.data?.filter((n) => Number(n.woShortage) > 0).length ?? "—"), icon: ShoppingCart, tone: "warning", onClick: () => setFilter("wo"), active: filter === "wo" },
        { label: t("needs.cards.belowMin"), value: String(query.data?.filter((n) => Number(n.belowMin) > 0).length ?? "—"), icon: ShoppingCart, tone: "danger", onClick: () => setFilter("min"), active: filter === "min" },
        { label: t("needs.cards.value"), value: <Money value={String(Math.round(total))} />, icon: ShoppingCart, tone: "info", onClick: selectAll, active: selected.size > 0 },
      ]}
      filterBar={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={selectAll} disabled={!rows.length}>
            {t("needs.selectAll")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            {t("needs.clear")}
          </Button>
        </div>
      }
    >
      <PurchaseRequestDialog
        open={preview}
        needs={chosen}
        openRequests={openRequests.flatMap((r) => r.lines.map((l) => ({ partCode: l.partCode, number: r.number, neededBy: r.neededBy })))}
        onClose={() => setPreview(false)}
      />
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.partId}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("needs.empty"), noRecordsDescription: t("needs.emptyHint") }}
      />
    </PageShell>
  );
}
