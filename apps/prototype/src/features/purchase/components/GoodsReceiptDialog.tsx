/**
 * Goods Receipt — Warehouse gudang tujuan mencatat penerimaan per PO (003 revisi).
 * Qty baik masuk stok dengan harga PO; reject masuk gudang reject tanpa nilai.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Input } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { useCreateGoodsReceipt, type PurchaseOrder } from "../purchase.api";

type Line = { partCode?: string; partName: string; ordered: string; qtyGood: string; qtyReject: string; rejectReason: string };

export function GoodsReceiptDialog({ po, onClose }: { po: PurchaseOrder | null; onClose: () => void }) {
  const { t } = useTranslation("purchase");
  const save = useCreateGoodsReceipt();
  const [lines, setLines] = useState<Line[]>([]);
  const open = po !== null;

  useEffect(() => {
    if (!po) return;
    setLines(
      po.lines.map((l) => ({
        partCode: l.partCode,
        partName: l.partName,
        ordered: l.qty,
        qtyGood: l.qty,
        qtyReject: "0",
        rejectReason: "",
      })),
    );
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat PO berubah saja
  }, [po?.id]);

  const setLine = (i: number, patch: Partial<Line>) => setLines((rows) => rows.map((r, ri) => (ri === i ? { ...r, ...patch } : r)));

  const submit = () => {
    if (!po) return;
    save.mutate(
      { poId: po.id, lines: lines.map((l) => ({ partCode: l.partCode, qtyGood: l.qtyGood, qtyReject: l.qtyReject, rejectReason: l.rejectReason || undefined })) },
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
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("receipts.titleModal", { po: po?.number ?? "" })}
      submitLabel={t("receipts.submit")}
      onSubmit={submit}
      isSubmitting={save.isPending}
      size="xl"
    >
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? (
        <MessageStrip className="mb-4" tone="danger">
          {save.error.message}
        </MessageStrip>
      ) : null}
      <p className="mb-3 text-sm text-muted-foreground">{t("receipts.hint", { destination: po?.destinationLabel ?? "" })}</p>
      <div className="space-y-3">
        {lines.map((line, i) => (
          <div key={line.partCode ?? i} className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr]">
            <div className="text-sm">
              <span className="block font-medium">{line.partName}</span>
              <span className="text-xs text-muted-foreground">{t("receipts.ordered", { qty: line.ordered })}</span>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">{t("receipts.qtyGood")}</span>
              <Input value={line.qtyGood} onChange={(e) => setLine(i, { qtyGood: e.target.value })} inputMode="decimal" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">{t("receipts.qtyReject")}</span>
              <Input value={line.qtyReject} onChange={(e) => setLine(i, { qtyReject: e.target.value })} inputMode="decimal" />
            </label>
            {Number(line.qtyReject) > 0 ? (
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">{t("receipts.rejectReason")}</span>
                <Input value={line.rejectReason} onChange={(e) => setLine(i, { rejectReason: e.target.value })} />
              </label>
            ) : null}
          </div>
        ))}
      </div>
    </FormModal>
  );
}
