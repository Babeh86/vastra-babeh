/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Semua mutasi stok (masuk/keluar) — klik baris membuka riwayat part-nya.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, Money, PageShell, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { partQueries } from "@/features/master/master.api";
import { MOVEMENT_TYPES, STORES, useMovements, type Movement, type MovementType, type Store } from "@/features/inventory/inventory.api";
import { useInventoryLabels, useWarehouseRefs } from "@/features/inventory/lib";
import { MovementFormModal } from "../components/MovementFormModal";

const selectClass = "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function MovementsPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const labels = useInventoryLabels();
  const canWrite = useHasPermission("warehouse.movement.write");
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState("");
  const [type, setType] = useState<"" | MovementType>("");
  const [store, setStore] = useState<"" | Store>("");
  const [direction, setDirection] = useState<"in" | "out" | null>(null);
  useEffect(() => {
    if (refs.myBranchId) setBranchId((current) => current || refs.myBranchId!);
  }, [refs.myBranchId]);

  const query = useMovements({ q: search, filter: { branchId, type, store }, sort: [{ field: "date", direction: "desc" }] });
  const partRows = partQueries.useLookup().data?.rows;
  const partOf = useMemo(() => new Map((partRows ?? []).map((p) => [p.id, p])), [partRows]);

  const columns = useMemo<DataTableColumn<Movement>[]>(
    () => [
      { id: "date", header: t("columns.date"), cell: ({ row }) => <DateValue value={row.original.date} kind="instant" /> },
      {
        id: "doc",
        header: t("columns.document"),
        cell: ({ row }) => (
          <div className="flex flex-col gap-1">
            <Status status={labels.type(row.original.type)} />
            <Code value={row.original.refNumber ?? row.original.number} />
          </div>
        ),
      },
      {
        id: "part",
        header: t("columns.part"),
        cell: ({ row }) => {
          const p = partOf.get(row.original.partId);
          return (
            <div className="flex flex-col">
              <span className="font-medium">{p?.name ?? row.original.partId}</span>
              <span className="text-xs text-muted-foreground">{p?.code}</span>
            </div>
          );
        },
      },
      {
        id: "where",
        header: t("columns.branchStore"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => `${refs.branchName(row.original.branchId)} · ${labels.store(row.original.store)}`,
      },
      { id: "party", header: t("columns.counterparty"), meta: { hideBelow: "lg" }, cell: ({ row }) => row.original.counterparty?.name ?? "—" },
      { id: "qty", header: t("columns.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} sign="always" tone={Number(row.original.qty) < 0 ? "danger" : "success"} /> },
      { id: "value", header: t("columns.value"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => <Money value={row.original.value} /> },
      { id: "user", header: t("columns.user"), meta: { hideBelow: "xl" }, cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.userName}</span> },
    ],
    [t, labels, refs, partOf],
  );

  return (
    <PageShell
      title={t("movement.title")}
      action={
        canWrite ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setDirection("out")}>
              <ArrowUp />
              {t("movement.out")}
            </Button>
            <Button size="sm" onClick={() => setDirection("in")}>
              <ArrowDown />
              {t("movement.in")}
            </Button>
          </div>
        ) : undefined
      }
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("movement.search")}
      filterBar={
        <div className="flex flex-wrap gap-2">
          <select aria-label={t("fields.branch")} value={branchId} onChange={(e) => setBranchId(e.target.value)} className={selectClass}>
            <option value="">{t("allBranches")}</option>
            {refs.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select aria-label={t("columns.type")} value={type} onChange={(e) => setType(e.target.value as "" | MovementType)} className={selectClass}>
            <option value="">{t("allTypes")}</option>
            {MOVEMENT_TYPES.map((m) => (
              <option key={m} value={m}>
                {t(`inventory:types.${m}`)}
              </option>
            ))}
          </select>
          <select aria-label={t("fields.store")} value={store} onChange={(e) => setStore(e.target.value as "" | Store)} className={selectClass}>
            <option value="">{t("allStores")}</option>
            {STORES.map((s) => (
              <option key={s} value={s}>
                {t(`inventory:stores.${s}`)}
              </option>
            ))}
          </select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/inventory/${row.partId}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("movement.empty"), noRecordsDescription: "" }}
      />
      <MovementFormModal direction={direction} onClose={() => setDirection(null)} />
    </PageShell>
  );
}
