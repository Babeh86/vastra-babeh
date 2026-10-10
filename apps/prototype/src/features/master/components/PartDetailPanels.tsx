/**
 * Panel detail Part yang muncul di dalam form (saat mengubah part): riwayat harga beli (009)
 * dan stok tercadang per project (007). Hanya baca.
 */
import { useTranslation } from "react-i18next";
import { ClockCounterClockwise, LockSimple } from "@phosphor-icons/react";
import { Code, DataTable, DateValue, Money, Qty, Surface, type DataTableColumn } from "@ozwals/ui";
import { LoadingState } from "@ozwals/platform-ui";
import { useCanSeeMoney } from "@ozwals/auth";
import { usePartPriceHistory, usePartReservations, type PartReservation, type PriceHistoryPoint } from "../master.api";

export function PartDetailPanels({ partId }: { partId: string }) {
  const { t } = useTranslation("master");
  const canSeeMoney = useCanSeeMoney();
  const history = usePartPriceHistory(partId);
  const reservations = usePartReservations(partId);

  const historyColumns: DataTableColumn<PriceHistoryPoint>[] = [
    { id: "date", header: t("parts.priceHistory.date"), cell: ({ row }) => <DateValue value={row.original.date} /> },
    { id: "vendor", header: t("parts.priceHistory.vendor"), cell: ({ row }) => row.original.vendorName },
    { id: "po", header: t("parts.priceHistory.po"), cell: ({ row }) => <Code value={row.original.poNumber} /> },
    { id: "qty", header: t("parts.priceHistory.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
    { id: "price", header: t("parts.priceHistory.price"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.unitPrice} /> },
  ];

  const reservationColumns: DataTableColumn<PartReservation>[] = [
    { id: "project", header: t("parts.reservations.project"), cell: ({ row }) => <Code value={row.original.projectNumber} /> },
    { id: "qty", header: t("parts.reservations.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
    { id: "at", header: t("parts.reservations.at"), meta: { hideBelow: "md" }, cell: ({ row }) => (row.original.reservedAt ? <DateValue value={row.original.reservedAt} /> : <span className="text-muted-foreground">—</span>) },
  ];

  return (
    <div className="space-y-5">
      {canSeeMoney ? (
        <Surface className="space-y-3">
          <div className="flex items-center gap-2">
            <ClockCounterClockwise className="text-muted-foreground" />
            <h3 className="font-medium">{t("parts.priceHistory.title")}</h3>
          </div>
          {history.isPending ? (
            <LoadingState variant="table" />
          ) : (
            <>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>{t("parts.priceHistory.min")}: <Money value={history.data?.min} inline /></span>
                <span>{t("parts.priceHistory.max")}: <Money value={history.data?.max} inline /></span>
                <span>{t("parts.priceHistory.avg12m")}: <Money value={history.data?.avg12m} inline /></span>
              </div>
              <DataTable
                columns={historyColumns}
                data={history.data?.items ?? []}
                getRowId={(row) => row.poNumber}
                bordered={false}
                labels={{ noRecordsTitle: t("parts.priceHistory.none"), noRecordsDescription: t("parts.priceHistory.noneHint") }}
              />
            </>
          )}
        </Surface>
      ) : null}

      <Surface className="space-y-3">
        <div className="flex items-center gap-2">
          <LockSimple className="text-muted-foreground" />
          <h3 className="font-medium">{t("parts.reservations.title")}</h3>
          <span className="text-sm text-muted-foreground">
            {t("parts.reservations.total")}: <Qty value={reservations.data?.totalReserved ?? "0"} inline weight="medium" />
          </span>
        </div>
        <DataTable
          columns={reservationColumns}
          data={reservations.data?.items ?? []}
          getRowId={(row) => row.projectNumber}
          bordered={false}
          labels={{ noRecordsTitle: t("parts.reservations.none"), noRecordsDescription: t("parts.reservations.noneHint") }}
        />
      </Surface>
    </div>
  );
}
