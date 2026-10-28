/**
 * Setujui bon pengambilan (013): qty boleh dikurangi (setujui sebagian) dengan alasan wajib,
 * plus bukti terima â€” nama penerima wajib, foto/catatan opsional. Stok keluar sebesar qty disetujui.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FileText, Paperclip, Trash } from "@phosphor-icons/react";
import { Button, Code, Input, Qty, Surface } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useBonPengambilanAction, type BonPengambilan, type BonProof } from "../warehouse.api";
import { generalError } from "../lib";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

export function ApproveBonDialog({ bon, onClose }: { bon: BonPengambilan | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const action = useBonPengambilanAction();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<BonProof[]>([]);

  useEffect(() => {
    if (!bon) return;
    setQty(Object.fromEntries(bon.lines.map((l) => [l.partCode, l.qty])));
    setReason("");
    setReceiverName("");
    setNote("");
    setProof([]);
    action.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat bon berubah saja
  }, [bon?.id]);

  if (!bon) return null;

  const shortage = bon.lines.some((l) => Number(qty[l.partCode] ?? "0") < Number(l.qty));
  const totalApproved = bon.lines.reduce((n, l) => n + Number(qty[l.partCode] ?? 0), 0);

  const submit = () => {
    action.mutate(
      {
        id: bon.id,
        action: "approve",
        body: { lines: bon.lines.map((l) => ({ partCode: l.partCode, qty: qty[l.partCode] ?? l.qty })), reason: reason || undefined, receiverName, proof, note: note || undefined },
      },
      {
        onSuccess: () => {
          toast.success(t("tasks.partial.approved"));
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <FormModal open title={t("tasks.partial.title", { number: bon.number })} description={t("tasks.partial.hint")} submitLabel={t("tasks.approve")} onSubmit={submit} isSubmitting={action.isPending} onOpenChange={(o) => !o && onClose()} size="lg">
      {generalError(action.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(action.error)}</MessageStrip> : null}

      <div className="space-y-3">
        <div className="hidden gap-2 px-1 text-xs text-muted-foreground sm:grid sm:grid-cols-[2fr_1fr_1fr]">
          <span>{t("tasks.detail.part")}</span>
          <span className="text-right">{t("tasks.partial.requested")}</span>
          <span className="text-right">{t("tasks.partial.approvedQty")}</span>
        </div>
        {bon.lines.map((l, i) => (
          <div key={l.partCode} className="grid items-center gap-2 sm:grid-cols-[2fr_1fr_1fr]">
            <div className="text-sm">
              <span className="block font-medium">{l.partName}</span>
              <Code value={l.partCode} />
            </div>
            <div className="text-right text-sm"><Qty value={l.qty} /></div>
            <Input
              aria-label={`${t("tasks.partial.approvedQty")} ${l.partName}`}
              value={qty[l.partCode] ?? l.qty}
              onChange={(e) => setQty((prev) => ({ ...prev, [l.partCode]: e.target.value }))}
              inputMode="decimal"
              className="text-right"
              data-field={`lines.${i}.qty`}
            />
          </div>
        ))}
        {shortage ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("tasks.partial.reason")}</span>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} data-field="reason" />
          </label>
        ) : null}
      </div>

      <Surface className="mt-4 space-y-3" padding="sm">
        <p className="text-sm font-medium">{t("tasks.partial.proofTitle")}</p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("tasks.partial.receiverName")}</span>
          <Input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} data-field="receiverName" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("tasks.partial.note")}</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-input)] border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-interactive-hover">
          <Paperclip /> {t("tasks.partial.addProof")}
          <input type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { const files = e.target.files; if (!files) return; setProof((rows) => [...rows, ...[...files].map((f) => ({ name: f.name, size: f.size, type: f.type || "application/octet-stream" }))]); }} />
        </label>
        {proof.length ? (
          <ul className="space-y-1 text-sm">
            {proof.map((p, i) => (
              <li key={`${p.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                <FileText className="text-muted-foreground" />
                <span className="flex-1 truncate">{p.name}</span>
                <Button type="button" size="icon-xs" variant="ghost" aria-label={t("tasks.partial.removeProof")} onClick={() => setProof((rows) => rows.filter((_, j) => j !== i))}><Trash /></Button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-sm text-muted-foreground">{t("tasks.partial.total", { qty: totalApproved })}</p>
      </Surface>
    </FormModal>
  );
}