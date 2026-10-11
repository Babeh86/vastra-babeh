/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Stok seluruh perusahaan: qty per cabang (terpisah), nilai dengan satu harga Inventory.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowsLeftRight, Clock, DownloadSimple, Plus, Coins, WarningCircle } from "@phosphor-icons/react";
import { Button, Code, DataTable, Money, PageShell, Qty, type DataTableColumn } from "@ozwals/ui";
import { downloadCsv } from "@ozwals/utils";
import { useItems, useSummary, type InventoryItem, type StoreGroup } from "../inventory.api";
import { useWarehouseRefs } from "../lib";

const GROUPS: StoreGroup[] = ["all", "stock", "fg", "reject"];

export function InventoryPage() {
  const { t } = useTranslation("inventory");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const [group, setGroup] = useState<StoreGroup>("all");
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState<string>("");
  const [categoryId, setCategoryId] = useState("");
  const [focus, setFocus] = useState<"" | "belowMin" | "idle">("");

  // Default ke cabang user; Superadmin melihat semua.
  useEffect(() => {
    if (refs.myBranchId) setBranchId((current) => current || refs.myBranchId!);
  }, [refs.myBranchId]);

  const query = useItems({
    q: search,
    filter: { store: group, branchId, categoryId, belowMin: focus === "belowMin" ? "1" : "", idle: focus === "idle" ? "1" : "" },
    sort: [{ field: "code", direction: "asc" }],
  });
  const summary = useSummary(branchId || undefined).data;
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const shownBranches = useMemo(() => (branchId ? refs.branches.filter((b) => b.id === branchId) : refs.branches), [branchId, refs.branches]);

  const columns = useMemo<DataTableColumn<InventoryItem>[]>(
    () => [
      { id: "code", header: t("columns.code"), cell: ({ row }) => <Code value={row.original.code} /> },
      {
        id: "name",
        header: t("columns.name"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="text-xs text-muted-foreground">{refs.categoryName(row.original.categoryId)}</span>
          </div>
        ),
      },
      ...shownBranches.map<DataTableColumn<InventoryItem>>((b) => ({
        id: `qty-${b.id}`,
        header: b.code,
        meta: { align: "end" },
        cell: ({ row }) => {
          const below = row.original.belowMin.includes(b.id);
          const reserved = row.original.reserved[b.id];
          const hasReserved = reserved !== undefined && Number(reserved) > 0;
          return (
            <div className="flex flex-col items-end gap-0.5">
              <span title={below ? t("belowMinHint") : undefined} className="inline-flex items-center gap-1">
                {below ? <WarningCircle className="text-danger" weight="fill" /> : null}
                <Qty value={row.original.qty[b.id] ?? "0"} tone={below ? "danger" : undefined} zeroLabel="—" />
              </span>
              {hasReserved ? (
                <span className="text-xs text-muted-foreground" title={t("reservedHint")}>
                  {t("reservedBadge", { qty: Number(reserved) })}
                </span>
              ) : null}
            </div>
          );
        },
      })),
      ...(shownBranches.length > 1
        ? [{ id: "total", header: t("columns.total"), meta: { align: "end" as const }, cell: ({ row }: { row: { original: InventoryItem } }) => <Qty value={row.original.totalQty} uom={refs.uomCode(row.original.uomId)} weight="medium" /> }]
        : []),
      { id: "price", header: t("columns.price"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => <Money value={row.original.avgPrice} /> },
      { id: "value", header: t("columns.value"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => <Money value={row.original.value} /> },
    ],
    [t, refs, shownBranches],
  );

  const toggle = (next: "belowMin" | "idle") => setFocus((current) => (current === next ? "" : next));

  return (
    <PageShell
      title={t("title")}
      action={
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadCsv(
                "inventory",
                ["code", "name", "category", ...refs.branches.map((b) => b.code), "total", "price", "value"],
                rows.map((r) => [r.code, r.name, refs.categoryName(r.categoryId), ...refs.branches.map((b) => r.qty[b.id] ?? "0"), r.totalQty, r.avgPrice, r.value]),
              )
            }
          >
            <DownloadSimple />
            {t("export")}
          </Button>
          {refs.isSuperadmin ? (
            <Button size="sm" onClick={() => navigate("/master/parts?new=1")}>
              <Plus />
              {t("newPart")}
            </Button>
          ) : null}
        </div>
      }
      cards={[
        { label: t("cards.value"), value: summary ? <Money value={summary.stockValue} /> : "—", icon: Coins },
        { label: t("cards.belowMin"), value: String(summary?.belowMinCount ?? "—"), icon: WarningCircle, tone: "danger", onClick: () => toggle("belowMin"), active: focus === "belowMin" },
        { label: t("cards.idle"), value: String(summary?.idleCount ?? "—"), icon: Clock, tone: "warning", onClick: () => toggle("idle"), active: focus === "idle" },
        { label: t("cards.transfers"), value: String(summary?.openTransfers ?? "—"), icon: ArrowsLeftRight, tone: "info", onClick: () => navigate("/warehouse/transfers") },
      ]}
      tabs={GROUPS.map((g) => ({ id: g, label: t(`groups.${g}`) }))}
      activeTab={group}
      onTabChange={(id) => setGroup(id as StoreGroup)}
      searchValue={search}
      onSearchChange={setSearch}
      filterBar={
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={t("filter.branch")}
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
          >
            <option value="">{t("filter.allBranches")}</option>
            {refs.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            aria-label={t("filter.category")}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
          >
            <option value="">{t("filter.allCategories")}</option>
            {refs.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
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
        labels={{ noRecordsTitle: t("empty.title"), noRecordsDescription: t("empty.description") }}
      />
    </PageShell>
  );
}
