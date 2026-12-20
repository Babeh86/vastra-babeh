/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Jalur Engineering: permintaan estimasi harga dari sales → Engineering mengestimasi (006) →
 * Estimated → Proceed to Quotation.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, FileText, Paperclip, Plus } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, Money, PageShell, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { MessageStrip } from "@ozwals/platform-ui";
import { toast } from "sonner";
import { usePriceRequests, useQuotePriceRequest, type PriceRequest, type PriceRequestStatus } from "../sales.api";
import { PriceRequestFormModal } from "../components/PriceRequestFormModal";
import { PriceRequestDetail } from "../components/PriceRequestDetail";
import { useCustomers, useSalesLabels, useSalesRole } from "../lib";

type Tab = "all" | PriceRequestStatus;

export function PriceRequestsPage() {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const labels = useSalesLabels();
  const role = useSalesRole();
  const customers = useCustomers();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<PriceRequest | null>(null);
  const query = usePriceRequests({ q: search, filter: { status: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });
  const quote = useQuotePriceRequest();

  /** Satu tombol aksi dipakai di baris tabel dan di detail (klik baris). */
  const renderAction = (row: PriceRequest) =>
    row.quotationId ? (
      <Button
        size="sm"
        variant={row.status === "estimated" ? "default" : "ghost"}
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/sales/quotations/${row.quotationId}`);
        }}
      >
        <FileText />
        {row.status === "estimated" ? t("priceRequest.continueQuotation") : t("priceRequest.openQuotation")}
      </Button>
    ) : row.status === "estimated" && role.canWrite ? (
      <Button
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          quote.mutate(row.id, {
            onSuccess: (q) => {
              toast.success(t("toast.quoted", { number: q.displayNumber }));
              navigate(`/sales/quotations/${q.id}`);
            },
          });
        }}
        disabled={quote.isPending}
      >
        {t("priceRequest.proceed")}
        <ArrowRight />
      </Button>
    ) : null;

  const columns = useMemo<DataTableColumn<PriceRequest>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "title",
        header: t("priceRequest.item"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.title}</span>
            <span className="text-xs text-muted-foreground">{customers.nameOf(row.original.customerId)}</span>
          </div>
        ),
      },
      { id: "qty", header: t("editor.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
      {
        id: "files",
        header: t("priceRequest.files"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
            <Paperclip />
            {row.original.files.length}
          </span>
        ),
      },
      {
        id: "estimate",
        header: t("priceRequest.estimate"),
        meta: { align: "end" },
        cell: ({ row }) =>
          row.original.estimate ? (
            <div className="flex flex-col items-end">
              <Money value={row.original.estimate.hpp} />
              <span className="text-xs text-muted-foreground">{t("priceRequest.hppPerUnit", { value: Number(row.original.estimate.hppPerUnit).toLocaleString("id-ID") })}</span>
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      { id: "status", header: t("columns.status"), cell: ({ row }) => <Status status={labels.prStatus(row.original.status)} /> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.createdAt} /> },
      {
        id: "action",
        header: "",
        cell: ({ row }) => renderAction(row.original),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- renderAction memakai deps yang sama
    [t, customers, labels, role.canWrite, quote, navigate],
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: t("tabs.all") },
    { id: "requested", label: t("priceRequest.status.requested") },
    { id: "on_process", label: t("priceRequest.status.on_process") },
    { id: "waiting_approval", label: t("priceRequest.status.waiting_approval") },
    { id: "estimated", label: t("priceRequest.status.estimated") },
    { id: "quoted", label: t("priceRequest.status.quoted") },
  ];

  return (
    <PageShell
      title={t("priceRequest.title")}
      action={
        role.canWrite ? (
          <Button size="sm" onClick={() => setParams({ new: "1" })}>
            <Plus />
            {t("priceRequest.new")}
          </Button>
        ) : undefined
      }
      tabs={tabs}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
    >
      {quote.error ? <MessageStrip tone="danger">{quote.error.message}</MessageStrip> : null}
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => setSelected(row)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("priceRequest.empty"), noRecordsDescription: t("priceRequest.emptyHint") }}
      />
      <PriceRequestFormModal open={params.get("new") === "1"} onClose={() => setParams({})} />
      <PriceRequestDetail pr={selected} onClose={() => setSelected(null)} footer={selected ? renderAction(selected) : null} />
    </PageShell>
  );
}
