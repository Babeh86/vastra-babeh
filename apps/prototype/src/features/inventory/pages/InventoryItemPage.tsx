/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu part: saldo per cabang × gudang dan riwayat lengkap (kapan masuk, dari siapa,
 * ke mana keluar, oleh siapa). Gudang cabang lain bisa langsung meminta transfer.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowsLeftRight } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, FieldGroup, Money, PageLayout, Qty, Section, Status, type DataTableColumn } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { multiplyDecimal } from "@ozwals/utils";
import { MOVEMENT_TYPES, useItem, useMovements, type Balance, type FgLot, type Movement, type MovementType, type Reservation } from "../inventory.api";
import { usePartPriceHistory, type PriceHistoryPoint } from "@/features/master/master.api";
import { useInventoryLabels, useWarehouseRefs } from "../lib";

export function InventoryItemPage() {
  const { partId } = useParams();
  const { t } = useTranslation("inventory");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const labels = useInventoryLabels();
  const canTransfer = useHasPermission("warehouse.transfer.write");
  const detail = useItem(partId);
  const history12m = usePartPriceHistory(partId);
  const [branchId, setBranchId] = useState("");
  const [type, setType] = useState<"" | MovementType>("");
  const history = useMovements({ filter: { partId: partId ?? "", branchId, type }, sort: [{ field: "date", direction: "desc" }] });

  const item = detail.data?.item;
  const uom = refs.uomCode(item?.uomId);
  const balances = useMemo(
    () =>
      [...(detail.data?.balances ?? [])].sort(
        (a, b) => refs.branches.findIndex((x) => x.id === a.branchId) - refs.branches.findIndex((x) => x.id === b.branchId) || a.store.localeCompare(b.store),
      ),
    [detail.data, refs.branches],
  );

  const balanceColumns = useMemo<DataTableColumn<Balance>[]>(
    () => [
      { id: "branch", header: t("columns.branch"), cell: ({ row }) => <span className="font-medium">{refs.branchName(row.original.branchId)}</span> },
      { id: "store", header: t("columns.store"), cell: ({ row }) => labels.store(row.original.store) },
      {
        id: "qty",
        header: t("columns.qty"),
        meta: { align: "end" },
        cell: ({ row }) => {
          const below = row.original.store === "stock" && item?.belowMin.includes(row.original.branchId);
          return <Qty value={row.original.qty} uom={uom} tone={below ? "danger" : undefined} weight="medium" />;
        },
      },
      {
        id: "reserved",
        header: t("columns.reserved"),
        meta: { align: "end", hideBelow: "md" },
        cell: ({ row }) =>
          Number(row.original.reserved) > 0 ? <Qty value={row.original.reserved} uom={uom} tone="warning" /> : <span className="text-muted-foreground">—</span>,
      },
      {
        id: "available",
        header: t("columns.available"),
        meta: { align: "end", hideBelow: "md" },
        cell: ({ row }) => <Qty value={row.original.available} uom={uom} />,
      },
      {
        id: "value",
        header: t("columns.value"),
        meta: { align: "end" },
        cell: ({ row }) => (row.original.store === "reject" ? <span className="text-muted-foreground">—</span> : <Money value={multiplyDecimal(row.original.qty, item?.avgPrice ?? "0") ?? "0"} />),
      },
      {
        id: "action",
        header: "",
        cell: ({ row }) =>
          canTransfer && row.original.store === "stock" && row.original.branchId !== refs.myBranchId && Number(row.original.qty) > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/warehouse/transfers?new=1&from=${row.original.branchId}&part=${partId}`);
              }}
            >
              <ArrowsLeftRight />
              {t("requestTransfer")}
            </Button>
          ) : null,
      },
    ],
    [t, refs, labels, item, uom, canTransfer, navigate, partId],
  );

  const reservationColumns = useMemo<DataTableColumn<Reservation>[]>(
    () => [
      { id: "project", header: t("detail.reservationProject"), cell: ({ row }) => <Code value={row.original.projectNumber} /> },
      { id: "branch", header: t("columns.branch"), meta: { hideBelow: "md" }, cell: ({ row }) => refs.branchName(row.original.branchId) },
      { id: "qty", header: t("columns.reserved"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} uom={uom} weight="medium" /> },
      { id: "at", header: t("columns.date"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.createdAt} kind="instant" /> },
    ],
    [t, refs, uom],
  );

  const fgLotColumns = useMemo<DataTableColumn<FgLot>[]>(
    () => [
      { id: "project", header: t("detail.fgLotProject"), cell: ({ row }) => <Code value={row.original.projectNumber} /> },
      { id: "store", header: t("columns.store"), meta: { hideBelow: "md" }, cell: ({ row }) => labels.store(row.original.store) },
      { id: "qty", header: t("columns.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} uom={uom} weight="medium" /> },
      { id: "cost", header: t("detail.fgLotCost"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.unitCost} /> },
      { id: "value", header: t("columns.value"), meta: { align: "end" }, cell: ({ row }) => <Money value={multiplyDecimal(row.original.qty, row.original.unitCost) ?? "0"} weight="medium" /> },
    ],
    [t, labels, uom],
  );

  const priceHistoryColumns = useMemo<DataTableColumn<PriceHistoryPoint>[]>(
    () => [
      { id: "date", header: t("detail.priceDate"), cell: ({ row }) => <DateValue value={row.original.date} /> },
      { id: "vendor", header: t("detail.priceVendor"), cell: ({ row }) => row.original.vendorName },
      { id: "po", header: t("detail.pricePo"), meta: { hideBelow: "md" }, cell: ({ row }) => <Code value={row.original.poNumber} /> },
      { id: "qty", header: t("columns.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
      { id: "price", header: t("detail.priceUnit"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.unitPrice} /> },
    ],
    [t],
  );

  const historyColumns = useMemo<DataTableColumn<Movement>[]>(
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
        id: "where",
        header: t("columns.branchStore"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => (
          <span className="text-sm">
            {refs.branchName(row.original.branchId)} · {labels.store(row.original.store)}
          </span>
        ),
      },
      {
        id: "party",
        header: t("columns.counterparty"),
        meta: { hideBelow: "sm" },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.counterparty?.name ?? "—"}</span>
            {row.original.note ? <span className="text-xs text-muted-foreground">{row.original.note}</span> : null}
          </div>
        ),
      },
      { id: "qty", header: t("columns.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} sign="always" tone={Number(row.original.qty) < 0 ? "danger" : "success"} /> },
      { id: "cost", header: t("columns.unitCost"), meta: { align: "end", hideBelow: "lg" }, cell: ({ row }) => <Money value={row.original.unitCost} /> },
      { id: "after", header: t("columns.balanceAfter"), meta: { align: "end", hideBelow: "md" }, cell: ({ row }) => <Qty value={row.original.balanceAfter} /> },
      { id: "user", header: t("columns.user"), meta: { hideBelow: "lg" }, cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.userName}</span> },
    ],
    [t, refs, labels],
  );

  if (detail.isPending) return <LoadingState variant="page" />;
  if (detail.isError || !item) return <ErrorState title={t("notFound")} description={detail.error?.message} />;

  return (
    <PageLayout
      title={item.name}
      headerActions={
        <Button size="sm" variant="ghost" onClick={() => navigate("/inventory")}>
          <ArrowLeft />
          {t("back")}
        </Button>
      }
    >
      <div className="space-y-6">
        <Section id="summary" title={t("detail.summary")}>
          <FieldGroup
            columns={4}
            fields={[
              { id: "code", label: t("columns.code"), value: <Code value={item.code} /> },
              { id: "category", label: t("detail.category"), value: refs.categoryName(item.categoryId) },
              { id: "total", label: t("detail.totalQty"), value: <Qty value={item.totalQty} uom={uom} inline align="start" /> },
              { id: "value", label: t("columns.value"), value: <Money value={item.value} inline /> },
              { id: "price", label: t("detail.price"), value: <Money value={item.avgPrice} inline /> },
              { id: "sell", label: t("detail.sellPrice"), value: item.sellPrice ? <Money value={item.sellPrice} inline /> : "—" },
              {
                id: "firstIn",
                label: t("detail.firstIn"),
                value: detail.data.firstIn ? (
                  <span>
                    <DateValue value={detail.data.firstIn.date} /> · {detail.data.firstIn.counterparty?.name ?? detail.data.firstIn.number}
                  </span>
                ) : "—",
              },
              {
                id: "lastOut",
                label: t("detail.lastOut"),
                value: detail.data.lastOut ? (
                  <span>
                    <DateValue value={detail.data.lastOut.date} /> · {detail.data.lastOut.counterparty?.name ?? detail.data.lastOut.number}
                  </span>
                ) : "—",
              },
            ]}
          />
          <p className="mt-3 text-xs text-muted-foreground">{t("detail.priceHint")}</p>
        </Section>

        <Section id="balances" title={t("detail.balances")} flush>
          <DataTable
            columns={balanceColumns}
            data={balances}
            getRowId={(row) => row.id}
            bordered={false}
            labels={{ noRecordsTitle: t("detail.noBalance"), noRecordsDescription: "" }}
          />
        </Section>

        <Section id="price-history" title={t("detail.priceHistory")} flush>
          <div className="flex flex-wrap gap-x-6 gap-y-1 px-1 pb-3 text-sm text-muted-foreground">
            <span>{t("detail.priceMin")}: <Money value={history12m.data?.min} inline /></span>
            <span>{t("detail.priceMax")}: <Money value={history12m.data?.max} inline /></span>
            <span>{t("detail.priceAvg")}: <Money value={history12m.data?.avg12m} inline /></span>
          </div>
          <DataTable
            columns={priceHistoryColumns}
            data={history12m.data?.items ?? []}
            getRowId={(row) => row.poNumber}
            bordered={false}
            labels={{ noRecordsTitle: t("detail.noPriceHistory"), noRecordsDescription: t("detail.noPriceHistoryHint") }}
          />
        </Section>

        <Section id="reservations" title={t("detail.reservations")} flush>
          <DataTable
            columns={reservationColumns}
            data={detail.data.reservations ?? []}
            getRowId={(row) => row.id}
            bordered={false}
            labels={{ noRecordsTitle: t("detail.noReservation"), noRecordsDescription: t("detail.noReservationHint") }}
          />
        </Section>

        {(detail.data.fgLots?.length ?? 0) > 0 ? (
          <Section id="fg-lots" title={t("detail.fgLots")} flush>
            <DataTable
              columns={fgLotColumns}
              data={detail.data.fgLots}
              getRowId={(row) => row.id}
              bordered={false}
            />
          </Section>
        ) : null}

        <Section
          id="history"
          title={t("detail.history")}
          flush
          actions={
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
                aria-label={t("filter.type")}
                value={type}
                onChange={(e) => setType(e.target.value as "" | MovementType)}
                className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
              >
                <option value="">{t("filter.allTypes")}</option>
                {MOVEMENT_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {t(`types.${m}`)}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <DataTable
            columns={historyColumns}
            data={history.data?.rows ?? []}
            isLoading={history.isPending}
            getRowId={(row) => row.id}
            enablePagination
            bordered={false}
            labels={{ noRecordsTitle: t("detail.noHistory"), noRecordsDescription: "" }}
          />
        </Section>
      </div>
    </PageLayout>
  );
}
