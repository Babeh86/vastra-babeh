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
import { ArrowRight, FileText, Paperclip, Plus, X } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, Input, Money, PageShell, Qty, SearchableSelect, Status, Textarea, type DataTableColumn } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { referenceQueries } from "@/features/master/master.api";
import { useCreatePriceRequest, usePriceRequests, useQuotePriceRequest, type PriceRequest, type PriceRequestStatus } from "../sales.api";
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
  const query = usePriceRequests({ q: search, filter: { status: tab === "all" ? "" : tab }, sort: [{ field: "createdAt", direction: "desc" }] });
  const quote = useQuotePriceRequest();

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
              <Money value={row.original.estimate.unitPrice} />
              <span className="text-xs text-muted-foreground">{t("priceRequest.leadTime", { days: row.original.estimate.leadTimeDays })}</span>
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
        cell: ({ row }) =>
          row.original.status === "estimated" && role.canWrite ? (
            <Button
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                quote.mutate(row.original.id, {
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
          ) : row.original.quotationId ? (
            <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); navigate(`/sales/quotations/${row.original.quotationId}`); }}>
              <FileText />
              {t("priceRequest.openQuotation")}
            </Button>
          ) : null,
      },
    ],
    [t, customers, labels, role.canWrite, quote, navigate],
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: t("tabs.all") },
    { id: "estimation_on_process", label: t("priceRequest.status.estimation_on_process") },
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
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("priceRequest.empty"), noRecordsDescription: t("priceRequest.emptyHint") }}
      />
      <PriceRequestFormModal open={params.get("new") === "1"} onClose={() => setParams({})} />
    </PageShell>
  );
}

const ACCEPT = ".jpg,.jpeg,.png,.dwg,.dxf,.xls,.xlsx,.pdf";

function PriceRequestFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation("sales");
  const customers = useCustomers();
  const materials = referenceQueries.materials.useLookup().data?.rows ?? [];
  const save = useCreatePriceRequest();
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [qty, setQty] = useState("1");
  const [materialId, setMaterialId] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<{ name: string; size: number; type: string; preview?: string }[]>([]);
  const fe = (f: string) => (save.error instanceof ApiError ? save.error.fieldErrors?.[f]?.[0] : undefined);

  const reset = () => {
    setCustomerId("");
    setTitle("");
    setQty("1");
    setMaterialId("");
    setNote("");
    setFiles([]);
    save.reset();
  };
  const close = () => {
    reset();
    onClose();
  };
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const picked = [...list].map((f) => ({ name: f.name, size: f.size, type: f.type || "application/octet-stream", preview: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined }));
    setFiles((cur) => [...cur, ...picked].slice(0, 5));
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && close()}
      title={t("priceRequest.new")}
      description={t("priceRequest.newHint")}
      submitLabel={t("priceRequest.create")}
      isSubmitting={save.isPending}
      size="lg"
      onSubmit={() =>
        save.mutate(
          { customerId, title, qty, materialId: materialId || undefined, note: note || undefined, files: files.map(({ name, size, type }) => ({ name, size, type })) },
          {
            onSuccess: (r) => {
              toast.success(t("toast.priceRequested", { number: r.number }));
              close();
            },
          },
        )
      }
    >
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip className="mb-3" tone="danger">{save.error.message}</MessageStrip> : null}
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="mb-2 block font-medium">{t("editor.customer")}</span>
          <SearchableSelect value={customerId} onChange={setCustomerId} options={customers.list.filter((c) => c.status === "aktif").map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))} placeholder={t("editor.pickCustomer")} searchPlaceholder={t("editor.search")} emptyMessage={t("editor.noResult")} />
          <Err text={fe("customerId")} />
        </div>
        <label className="block sm:col-span-2">
          <span className="mb-2 block font-medium">{t("priceRequest.item")}</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("priceRequest.itemPlaceholder")} />
          <Err text={fe("title")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("editor.qty")}</span>
          <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(",", "."))} />
          <Err text={fe("qty")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("priceRequest.material")}</span>
          <select value={materialId} onChange={(e) => setMaterialId(e.target.value)} className="h-[var(--control-h)] w-full rounded-[var(--radius-input)] border border-border bg-surface px-2">
            <option value="">{t("priceRequest.pickMaterial")}</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <span className="mb-2 block font-medium">{t("priceRequest.files")}</span>
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-[var(--radius-card)] border border-dashed border-border p-4 text-center text-muted-foreground hover:bg-interactive-hover">
            <Paperclip size={20} />
            <span>{t("priceRequest.filesHint")}</span>
            <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </label>
          <Err text={fe("files")} />
          {files.length ? (
            <ul className="mt-2 space-y-1">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                  {f.preview ? <img src={f.preview} alt="" className="size-8 rounded object-cover" /> : <FileText size={20} className="text-muted-foreground" />}
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
                  <Button type="button" size="icon-xs" variant="ghost" aria-label={t("priceRequest.removeFile")} onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <label className="block sm:col-span-2">
          <span className="mb-2 block font-medium">{t("terms.notes")}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}

function Err({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs text-danger">{text}</span> : null;
}
