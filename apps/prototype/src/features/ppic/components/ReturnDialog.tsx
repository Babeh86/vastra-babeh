/** Dialog retur sisa bahan: PPIC mengembalikan sisa material ke gudang. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Input, Qty, Textarea } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import type { PpicBon } from "../ppic.api";

export function ReturnDialog({
  bon,
  open,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  bon: PpicBon | null;
  open: boolean;
  onClose: () => void;
  onSubmit: (body: { lines: { partCode: string; qty: string }[]; note?: string }) => void;
  pending: boolean;
  error: unknown;
}) {
  const { t } = useTranslation("ppic");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open || !bon) return;
    setQty(Object.fromEntries(bon.lines.map((l) => [l.partCode, "0"])));
    setNote("");
  }, [open, bon]);

  const general = error instanceof ApiError ? error.message : error ? String((error as Error).message ?? error) : null;
  const fe = (field: string) => (error instanceof ApiError ? error.fieldErrors?.[field]?.[0] : undefined);
  const lines = bon?.lines.filter((l) => Number(l.issuedQty ?? 0) > 0) ?? [];
  const anyQty = lines.some((l) => Number(qty[l.partCode] ?? 0) > 0);

  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("returnDialog.title")}
      description={bon ? t("returnDialog.description", { number: bon.number }) : undefined}
      submitLabel={t("returnDialog.submit")}
      submitDisabled={!anyQty}
      isSubmitting={pending}
      size="lg"
      onSubmit={() => onSubmit({ lines: lines.filter((l) => Number(qty[l.partCode] ?? 0) > 0).map((l) => ({ partCode: l.partCode, qty: qty[l.partCode]! })), note: note || undefined })}
    >
      {general ? <MessageStrip className="mb-3" tone="danger">{general}</MessageStrip> : null}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 pr-3 font-medium">{t("bon.columns.part")}</th>
              <th className="pb-2 pr-3 text-right font-medium">{t("bonPrint.issued")}</th>
              <th className="pb-2 text-right font-medium">{t("returnDialog.qty")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.partCode} className="border-t border-border">
                <td className="py-2 pr-3">
                  <div className="flex flex-col">
                    <span className="font-medium">{l.partName}</span>
                    <span className="text-xs text-muted-foreground">{l.partCode}</span>
                  </div>
                </td>
                <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.issuedQty ?? "0"} uom={l.uom} /></td>
                <td className="py-2 text-right">
                  <Input
                    aria-label={`${l.partCode} ${t("returnDialog.qty")}`}
                    inputMode="decimal"
                    value={qty[l.partCode] ?? "0"}
                    onChange={(e) => setQty((cur) => ({ ...cur, [l.partCode]: e.target.value.replace(",", ".") }))}
                    className="ml-auto w-24 text-right tabular-nums"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fe("lines") ? <span className="mt-2 block text-xs text-danger">{fe("lines")}</span> : null}
      <label className="mt-4 block text-sm">
        <span className="mb-2 block font-medium">{t("returnDialog.note")}</span>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="mt-2 text-xs text-muted-foreground">{t("returnDialog.hint")}</p>
    </FormModal>
  );
}
