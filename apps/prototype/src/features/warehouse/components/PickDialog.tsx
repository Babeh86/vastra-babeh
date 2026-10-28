/**
 * Picking surat jalan dari layar tugas (013): ceklis tiap item, lalu Selesai picking.
 * Memanggil endpoint pick yang sudah ada (stok keluar, status SJ â†’ dalam pengiriman).
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle } from "@phosphor-icons/react";
import { Code, Qty, Surface } from "@ozwals/ui";
import { FormModal, MessageStrip } from "@ozwals/platform-ui";
import { useDelivery, useDeliveryAction } from "@/features/sales/orders.api";
import { generalError } from "../lib";

export function PickDialog({ deliveryId, onClose }: { deliveryId: string | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const delivery = useDelivery(deliveryId ?? undefined).data;
  const action = useDeliveryAction();
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setChecked({});
    action.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat SJ berubah saja
  }, [deliveryId]);

  if (!deliveryId || !delivery) {
    return null;
  }

  const lines = delivery.lines.filter((l) => l.type === "part");
  const allChecked = lines.length > 0 && lines.every((l) => checked[l.soLineId]);

  const submit = () => {
    action.mutate(
      { id: delivery.id, action: "pick" },
      {
        onSuccess: () => {
          toast.success(t("tasks.pick.done"));
          onClose();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <FormModal
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("tasks.pick.title", { number: delivery.number })}
      description={t("tasks.pick.hint")}
      submitLabel={t("tasks.pick.submit")}
      onSubmit={submit}
      isSubmitting={action.isPending}
      size="lg"
    >
      {generalError(action.error) ? <MessageStrip className="mb-4" tone="danger">{generalError(action.error)}</MessageStrip> : null}
      <div className="space-y-2">
        {lines.map((l) => (
          <label key={l.soLineId} className="flex items-center gap-3 rounded-[var(--radius-input)] border border-border px-3 py-2 text-sm">
            <input
              type="checkbox"
              aria-label={`${t("tasks.pick.check")} ${l.name}`}
              checked={!!checked[l.soLineId]}
              onChange={(e) => setChecked((prev) => ({ ...prev, [l.soLineId]: e.target.checked }))}
              className="size-4 accent-primary"
            />
            <span className="flex-1">
              <span className="block font-medium">{l.name}</span>
              <Code value={l.refId ?? "-"} />
            </span>
            <Qty value={l.qty} uom={l.uom} />
          </label>
        ))}
      </div>
      <Surface className="mt-3 flex items-center justify-between gap-3" padding="sm">
        <p className="text-sm text-muted-foreground">
          {t("tasks.pick.checked", { done: Object.values(checked).filter(Boolean).length, total: lines.length })}
        </p>
        <span className="text-sm font-medium">{allChecked ? t("tasks.pick.ready") : t("tasks.pick.notReady")}</span>
      </Surface>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
        <CheckCircle /> {t("tasks.pick.note")}
      </p>
    </FormModal>
  );
}