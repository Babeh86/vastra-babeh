/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Purchase — detail GR (012): qty baik / reject per item, keputusan Purchasing,
 * dan permintaan ganti ke vendor. Gudang melihat halaman yang sama tanpa aksi.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowsClockwise, ArrowLeft, CheckCircle, FileText } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, FieldGroup, Money, PageShell, Qty, Section, Status, Surface, type DataTableColumn } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { useGoodsReceipt, useGoodsReceiptDecision, usePurchaseOrder, type GoodsReceipt } from "../purchase.api";
import { usePurchaseLabels } from "../lib";
import { ReplacementDialog } from "../components/ReplacementDialog";

type Line = GoodsReceipt["lines"][number];

export function GoodsReceiptPage() {
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const { id } = useParams();
  const canDecide = useHasPermission("purchase.receipt.approve");
  const query = useGoodsReceipt(id);
  const decide = useGoodsReceiptDecision();
  const labels = usePurchaseLabels();
  const [replacing, setReplacing] = useState(false);
  const poQuery = usePurchaseOrder(query.data?.poId);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("detail.notFound")} />;
  const gr = query.data;
  const po = poQuery.data;

  const columns: DataTableColumn<Line>[] = [
    { id: "code", header: t("columns.code"), cell: ({ row }) => <Code value={row.original.partCode ?? "—"} /> },
    { id: "part", header: t("columns.part"), cell: ({ row }) => <span className="font-medium">{row.original.partName}</span> },
    { id: "ordered", header: t("receiptDetail.ordered"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.ordered} /> },
    { id: "good", header: t("receiptDetail.good"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.received} /> },
    { id: "reject", header: t("receiptDetail.reject"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.reject} /> },
    {
      id: "shortage",
      header: t("receiptDetail.shortage"),
      meta: { align: "end" },
      cell: ({ row }) => {
        const shortage = Number(row.original.ordered) - Number(row.original.received) - Number(row.original.reject);
        return shortage > 0 ? <Qty value={String(shortage)} /> : <span className="text-muted-foreground">—</span>;
      },
    },
    {
      id: "match",
      header: t("receiptDetail.match"),
      cell: ({ row }) => {
        const poLine = po?.lines.find((l) => l.partCode === row.original.partCode);
        if (!poLine) return <span className="text-muted-foreground">—</span>;
        const same = Number(poLine.qty) === Number(row.original.ordered);
        return (
          <Status
            status={{
              id: same ? "match" : "diff",
              label: same ? t("receiptDetail.matchOk") : t("receiptDetail.matchDiff", { po: poLine.qty }),
              tone: same ? "success" : "warning",
            }}
          />
        );
      },
    },
    { id: "reason", header: t("receiptDetail.rejectReason"), cell: ({ row }) => row.original.rejectReason ?? <span className="text-muted-foreground">—</span> },
  ];

  const good = gr.lines.reduce((n, l) => n + Number(l.received), 0);
  const reject = gr.lines.reduce((n, l) => n + Number(l.reject), 0);

  return (
    <PageShell
      variant="detail"
      title={gr.number}
      action={
        <Button size="sm" variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft /> {t("detail.back")}
        </Button>
      }
      cards={[
        { label: t("receipts.po"), value: <Code value={gr.poNumber} /> },
        { label: t("columns.vendor"), value: gr.vendorName },
        { label: t("receipts.receivedAt"), value: <DateValue value={gr.receivedAt} /> },
        {
          label: t("receiptDetail.conditionLabel"),
          value: (
            <Status
              status={{
                id: gr.condition,
                label: t(`receiptDetail.condition.${gr.condition}`),
                tone: gr.condition === "complete" ? "success" : gr.condition === "reject" ? "danger" : "warning",
              }}
            />
          ),
        },
        { label: t("receiptDetail.sender"), value: gr.sender ?? "—" },
        {
          label: t("columns.status"),
          value: (
            <Status
              status={{
                id: gr.status,
                label: t(`receiptStatus.${gr.status}`),
                tone: gr.status === "approved" ? "success" : gr.status === "replacement" ? "danger" : "warning",
              }}
            />
          ),
        },
        { label: t("receiptDetail.good"), value: <Qty value={String(good)} /> },
        { label: t("receiptDetail.reject"), value: <Qty value={String(reject)} /> },
      ]}
    >
      <div className="space-y-5">
        <Surface padding="none">
          <DataTable columns={columns} data={gr.lines} getRowId={(row) => row.id} bordered={false} />
        </Surface>

        {/* Detail PO sebagai pembanding: apakah barang yang diterima sesuai pesanan. */}
        <Section id="po" title={t("receiptDetail.poTitle")}>
          {po ? (
            <>
              <FieldGroup
                columns={3}
                fields={[
                  { id: "number", label: t("receiptDetail.poNumber"), value: <Code value={po.number} /> },
                  { id: "vendor", label: t("columns.vendor"), value: po.vendorName },
                  { id: "status", label: t("columns.status"), value: <Status status={labels.po(po.status)} /> },
                  { id: "orderDate", label: t("receiptDetail.poOrderDate"), value: <DateValue value={po.orderDate} /> },
                  { id: "expected", label: t("receiptDetail.poExpected"), value: <DateValue value={po.expectedDate} /> },
                  { id: "term", label: t("receiptDetail.poTerm"), value: t("receiptDetail.days", { count: po.paymentTermDays }) },
                  { id: "destination", label: t("receiptDetail.poDestination"), value: po.destinationLabel },
                  { id: "total", label: t("receiptDetail.poTotal"), value: <Money value={po.total} weight="medium" /> },
                ]}
              />
              <div className="mt-4">
                <DataTable
                  columns={[
                    { id: "code", header: t("columns.code"), cell: ({ row }) => <Code value={row.original.partCode} /> },
                    { id: "part", header: t("columns.part"), cell: ({ row }) => row.original.partName },
                    { id: "qty", header: t("receiptDetail.poQty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} uom={row.original.uom} /> },
                    { id: "price", header: t("receiptDetail.poPrice"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.unitPrice} /> },
                    { id: "total", header: t("columns.total"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.total} weight="medium" /> },
                  ]}
                  data={po.lines}
                  getRowId={(row) => row.id}
                  bordered={false}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("receiptDetail.poLoading")}</p>
          )}
        </Section>

        <Section id="documents" title={t("receiptDetail.documents")}>
          {gr.documents.length ? (
            <ul className="space-y-1 text-sm">
              {gr.documents.map((d, i) => (
                <li key={`${d.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                  <FileText className="text-muted-foreground" />
                  <span className="flex-1 truncate">{d.name}</span>
                  <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(d.size / 1024))} KB</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("receiptDetail.noDocuments")}</p>
          )}
        </Section>

        <Surface className="space-y-2">
          <h3 className="font-medium">{t("receiptDetail.audit")}</h3>
          <p className="text-sm text-muted-foreground">{t("receiptDetail.recordedBy", { name: gr.recordedBy })}</p>
          {gr.decidedBy ? <p className="text-sm text-muted-foreground">{t("receiptDetail.decidedBy", { name: gr.decidedBy })}</p> : null}
          {gr.replacement ? (
            <div className="space-y-1 rounded-[var(--radius-input)] border border-border p-3 text-sm">
              <p className="font-medium">{t("receiptDetail.replacementRequest")}</p>
              <p>{t("receiptDetail.actionsLabel", { actions: gr.replacement.actions.map((a) => t(`receiptDetail.action.${a}`)).join(", ") })}</p>
              <p>{t("receiptDetail.dueDate", { date: gr.replacement.dueDate })}</p>
              <p>{t("receiptDetail.reason", { reason: gr.replacement.reason })}</p>
            </div>
          ) : null}
        </Surface>

        {canDecide && gr.status === "pending" ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setReplacing(true)} disabled={decide.isPending}>
              <ArrowsClockwise /> {t("receipts.requestReplacement")}
            </Button>
            <Button
              size="sm"
              disabled={decide.isPending}
              onClick={() =>
                decide.mutate(
                  { id: gr.id, action: "approve" },
                  { onSuccess: () => toast.success(t("receipts.approved")), onError: (error) => toast.error(error.message) },
                )
              }
            >
              <CheckCircle /> {t("receipts.approve")}
            </Button>
          </div>
        ) : null}
      </div>

      <ReplacementDialog gr={replacing ? gr : null} onClose={() => setReplacing(false)} />
    </PageShell>
  );
}