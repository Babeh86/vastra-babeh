/**
 * @floorplan P-04 — One thing, with its sections.
 * @reference /design/floorplans/object-page
 *
 * Purchase — detail Request: perbandingan penawaran vendor + riwayat harga part.
 * Vendor hanya melampirkan PDF; harga hasil baca ditinjau Purchasing.
 */
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Sparkle } from "@phosphor-icons/react";
import {
  Badge,
  Button,
  Code,
  DataTable,
  DateValue,
  Money,
  PageShell,
  Qty,
  Status,
  Surface,
  type DataTableColumn,
} from "@ozwals/ui";
import { LoadingState, ErrorState } from "@ozwals/platform-ui";
import {
  usePurchaseRequest,
  type PriceHistoryPoint,
  type PurchaseLine,
  type VendorQuote,
} from "../purchase.api";
import { usePurchaseLabels } from "../lib";

export function PurchaseRequestPage() {
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = usePurchaseLabels();
  const query = usePurchaseRequest(id);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("detail.notFound")} />;
  const r = query.data;

  const lineColumns: DataTableColumn<PurchaseLine>[] = [
    {
      id: "code",
      header: t("columns.code"),
      cell: ({ row }) => <Code value={row.original.partCode} />,
    },
    {
      id: "name",
      header: t("columns.part"),
      cell: ({ row }) => <span className="font-medium">{row.original.partName}</span>,
    },
    {
      id: "qty",
      header: t("columns.qty"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.qty} uom={row.original.uom} />,
    },
    {
      id: "price",
      header: t("columns.price"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.unitPrice} />,
    },
    {
      id: "total",
      header: t("columns.total"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.total} weight="medium" />,
    },
  ];

  const quoteColumns: DataTableColumn<VendorQuote>[] = [
    {
      id: "vendor",
      header: t("compare.vendor"),
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.original.vendorName}</span>
          {row.original.isCheapest ? (
            <Badge variant="success">{t("compare.cheapest")}</Badge>
          ) : null}
          {row.original.isFastest ? <Badge variant="info">{t("compare.fastest")}</Badge> : null}
        </div>
      ),
    },
    {
      id: "unit",
      header: t("compare.unitPrice"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.unitPrice} />,
    },
    {
      id: "total",
      header: t("compare.total"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.totalPrice} weight="medium" />,
    },
    {
      id: "lead",
      header: t("compare.leadTime"),
      meta: { align: "end" },
      cell: ({ row }) => t("compare.days", { count: row.original.leadTimeDays }),
    },
    {
      id: "term",
      header: t("compare.term"),
      meta: { align: "end" },
      cell: ({ row }) => t("compare.days", { count: row.original.paymentTermDays }),
    },
  ];

  const historyColumns: DataTableColumn<PriceHistoryPoint>[] = [
    {
      id: "date",
      header: t("history.date"),
      cell: ({ row }) => <DateValue value={row.original.date} />,
    },
    { id: "vendor", header: t("history.vendor"), cell: ({ row }) => row.original.vendorName },
    {
      id: "po",
      header: t("history.po"),
      cell: ({ row }) => <Code value={row.original.poNumber} />,
    },
    {
      id: "qty",
      header: t("history.qty"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.qty} />,
    },
    {
      id: "price",
      header: t("history.price"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.unitPrice} />,
    },
  ];

  const recommended = r.quotes.find((q) => q.vendorId === r.recommendedVendorId);

  return (
    <PageShell
      variant="detail"
      title={r.number}
      action={
        <Button size="sm" variant="outline" onClick={() => navigate("/purchase/requests")}>
          <ArrowLeft /> {t("detail.back")}
        </Button>
      }
      cards={[
        { label: t("detail.origin"), value: r.originLabel },
        { label: t("detail.destination"), value: r.destinationLabel },
        { label: t("detail.neededBy"), value: <DateValue value={r.neededBy} /> },
        {
          label: t("columns.status"),
          value: <Status status={labels.request(r.status)} />,
          tone: "info",
        },
      ]}
    >
      <div className="space-y-5">
        <Surface padding="none">
          <DataTable
            columns={lineColumns}
            data={r.lines}
            getRowId={(row) => row.id}
            bordered={false}
          />
        </Surface>

        {r.quotes.length > 0 ? (
          <Surface className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{t("compare.title")}</h3>
              {recommended ? (
                <span className="inline-flex items-center gap-1 text-sm text-primary">
                  <Sparkle weight="fill" />{" "}
                  {t("compare.suggestion", { vendor: recommended.vendorName })}
                </span>
              ) : null}
            </div>
            <DataTable
              columns={quoteColumns}
              data={r.quotes}
              getRowId={(row) => row.vendorId}
              bordered={false}
            />
          </Surface>
        ) : (
          <Surface>
            <p className="text-sm text-muted-foreground">{t("compare.none")}</p>
          </Surface>
        )}

        <Surface className="space-y-3">
          <h3 className="font-medium">{t("history.title")}</h3>
          <DataTable
            columns={historyColumns}
            data={r.priceHistory}
            getRowId={(row) => row.poNumber}
            bordered={false}
            labels={{
              noRecordsTitle: t("history.none"),
              noRecordsDescription: t("history.noneHint"),
            }}
          />
        </Surface>
      </div>
    </PageShell>
  );
}
