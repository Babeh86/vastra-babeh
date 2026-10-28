/**
 * Catat GR (012) — Warehouse gudang tujuan mencatat penerimaan per PO.
 * Gudang menentukan hasil (diterima seluruhnya / reject / kurang) lewat qty yang dicatat,
 * membandingkannya dengan detail PO, mencatat pengirim, dan melampirkan dokumen.
 * Stok & status PO baru berubah setelah Purchasing menyetujui.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FileText, Paperclip, Trash } from "@phosphor-icons/react";
import { Button, Code, Input, Money, Qty, Status, Surface } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useCreateGoodsReceipt, conditionOf, type PurchaseOrder, type ReceiptDocument } from "@/features/purchase/purchase.api";
import { useFormatters } from "@ozwals/utils";
import { generalError } from "../lib";

type Line = { partCode?: string; partName: string; ordered: string; unitPrice: string; qtyGood: string; qtyReject: string; rejectReason: string };

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx";

export function GoodsReceiptDialog({ po, onClose }: { po: PurchaseOrder | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const save = useCreateGoodsReceipt();
  const { formatDate } = useFormatters();
  const [lines, setLines] = useState<Line[]>([]);
  const [sender, setSender] = useState("");
  const [receivedAt, setReceivedAt] = useState("");
  const [documents, setDocuments] = useState<ReceiptDocument[]>([]);
  const open = po !== null;

  useEffect(() => {
    if (!po) return;
    setLines(
      po.lines.map((l) => ({
        partCode: l.partCode,
        partName: l.partName,
        ordered: l.qty,
        unitPrice: l.unitPrice,
        qtyGood: l.qty,
        qtyReject: "0",
        rejectReason: "",
      })),
    );
    setSender("");
    setReceivedAt(new Date().toISOString().slice(0, 10));
    setDocuments([]);
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat PO berubah saja
  }, [po?.id]);

  const setLine = (i: number, patch: Partial<Line>) => setLines((rows) => rows.map((r, ri) => (ri === i ? { ...r, ...patch } : r)));

  // Hasil penerimaan mengikuti angka yang diisi — sama dengan yang dihitung server.
  const condition = useMemo(
    () => conditionOf(lines.map((l) => ({ ordered: l.ordered, received: l.qtyGood || "0", reject: l.qtyReject || "0" }))),
    [lines],
  );
  const conditionTone = condition === "complete" ? "success" : condition === "reject" ? "danger" : "warning";
  const totalGood = lines.reduce((n, l) => n + Number(l.qtyGood || 0), 0);
  const totalReject = lines.reduce((n, l) => n + Number(l.qtyReject || 0), 0);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    setDocuments((rows) => [
      ...rows,
      ...[...files].map((f) => ({ name: f.name, size: f.size, type: f.type || "application/octet-stream" })),
    ]);
  };

  const submit = () => {
    if (!po) return;
    save.mutate(
      {
        poId: po.id,
        receivedAt: receivedAt || undefined,
        sender: sender.trim() || undefined,
        documents,
        lines: lines.map((l) => ({ partCode: l.partCode, qtyGood: l.qtyGood, qtyReject: l.qtyReject, rejectReason: l.rejectReason || undefined })),
      },
      {
        onSuccess: () => {
          toast.success(t("receipts.saved"));
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <FormModal open={open} onOpenChange={(o) => !o && onClose()} title={t("receipts.titleModal", { po: po?.number ?? "" })} submitLabel={t("receipts.submit")} onSubmit={submit} isSubmitting={save.isPending} size="xl">
      {generalError(save.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(save.error)}</MessageStrip> : null}

      {/* Detail PO sebagai pembanding: vendor, tanggal, termin, dan total. */}
      <Surface className="mb-4 space-y-3" padding="sm">
        <h3 className="text-sm font-medium">{t("receipts.poTitle")}</h3>
        <dl className="grid gap-2 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poNumber")}</dt><dd><Code value={po?.number ?? ""} /></dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.colVendor")}</dt><dd className="font-medium">{po?.vendorName}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poOrderDate")}</dt><dd>{po ? formatDate(po.orderDate) : "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poExpected")}</dt><dd>{po ? formatDate(po.expectedDate) : "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poDestination")}</dt><dd>{po?.destinationLabel}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poTerm")}</dt><dd>{t("receipts.days", { count: po?.paymentTermDays ?? 0 })}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.poTotal")}</dt><dd><Money value={po?.total ?? "0"} weight="medium" /></dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("receipts.result")}</dt><dd><Status status={{ id: condition, label: t(`receipts.condition.${condition}`), tone: conditionTone }} /></dd></div>
        </dl>
      </Surface>

      <p className="mb-3 text-sm text-muted-foreground">{t("receipts.hint")}</p>

      {/* Baris per item: qty PO sebagai pembanding, qty baik, reject, dan kekurangan otomatis. */}
      <div className="space-y-3">
        <div className="hidden gap-2 px-1 text-xs text-muted-foreground sm:grid sm:grid-cols-[2fr_repeat(5,1fr)]">
          <span>{t("receipts.colItem")}</span>
          <span className="text-right">{t("receipts.poQty")}</span>
          <span className="text-right">{t("receipts.qtyGood")}</span>
          <span className="text-right">{t("receipts.qtyReject")}</span>
          <span className="text-right">{t("receipts.qtyShortage")}</span>
          <span className="text-right">{t("receipts.amount")}</span>
        </div>
        {lines.map((line, i) => {
          const shortage = Number(line.ordered) - Number(line.qtyGood || 0) - Number(line.qtyReject || 0);
          return (
            <div key={line.partCode ?? i} className="grid items-end gap-2 sm:grid-cols-[2fr_repeat(5,1fr)]">
              <div className="text-sm">
                <span className="block font-medium">{line.partName}</span>
                <span className="text-xs text-muted-foreground">
                  {line.partCode} · {t("receipts.unitPrice", { price: Number(line.unitPrice).toLocaleString("id-ID") })}
                </span>
                {Number(line.qtyReject) > 0 ? (
                  <Input className="mt-1" aria-label={t("receipts.rejectReason")} placeholder={t("receipts.rejectReason")} value={line.rejectReason} onChange={(e) => setLine(i, { rejectReason: e.target.value })} />
                ) : null}
              </div>
              <div className="text-right text-sm"><Qty value={line.ordered} /></div>
              <Input aria-label={t("receipts.qtyGood")} value={line.qtyGood} onChange={(e) => setLine(i, { qtyGood: e.target.value })} inputMode="decimal" className="text-right" />
              <Input aria-label={t("receipts.qtyReject")} value={line.qtyReject} onChange={(e) => setLine(i, { qtyReject: e.target.value })} inputMode="decimal" className="text-right" />
              <div className={`text-right text-sm ${shortage > 0 ? "font-medium text-danger" : "text-muted-foreground"}`}>{shortage > 0 ? shortage : "—"}</div>
              <div className="text-right text-sm"><Money value={String(Number(line.qtyGood || 0) * Number(line.unitPrice))} /></div>
            </div>
          );
        })}
      </div>

      <Surface className="mt-4 space-y-3" padding="sm">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("receipts.sender")}</span>
            <Input value={sender} onChange={(e) => setSender(e.target.value)} placeholder={t("receipts.senderPlaceholder")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("receipts.receivedDate")}</span>
            <Input type="date" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} />
          </label>
          <div className="text-sm">
            <span className="block text-xs text-muted-foreground">{t("receipts.totals")}</span>
            <span className="font-medium">{t("receipts.qtySummary", { good: totalGood, reject: totalReject })}</span>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs text-muted-foreground">{t("receipts.documentsHint")}</p>
          <label className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-input)] border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-interactive-hover">
            <Paperclip />
            {t("receipts.addDocument")}
            <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </label>
          {documents.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {documents.map((d, i) => (
                <li key={`${d.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                  <FileText className="text-muted-foreground" />
                  <span className="flex-1 truncate">{d.name}</span>
                  <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(d.size / 1024))} KB</span>
                  <Button type="button" size="icon-xs" variant="ghost" aria-label={t("receipts.removeDocument")} onClick={() => setDocuments((rows) => rows.filter((_, j) => j !== i))}>
                    <Trash />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Surface>
    </FormModal>
  );
}