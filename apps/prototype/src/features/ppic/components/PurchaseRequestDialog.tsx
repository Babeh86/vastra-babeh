/**
 * Dialog pratinjau Purchase Request dari PPIC: periksa material & qty, pilih urgensi, baru kirim
 * ke Purchasing. Barang yang sudah dipesan sebelumnya ditandai supaya tidak dobel.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clock, Flame, ShoppingCart, Timer } from "@phosphor-icons/react";
import { Badge, Button, Code, Money, Qty } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { URGENCIES, URGENCY_DAYS, useRequestPurchase, type MaterialNeed, type Urgency } from "../ppic.api";

const URGENCY_META: Record<Urgency, { icon: React.ElementType; tone: "danger" | "warning" | "success" }> = {
  urgent: { icon: Flame, tone: "danger" },
  medium: { icon: Clock, tone: "warning" },
  standard: { icon: Timer, tone: "success" },
};

/** Material yang sudah pernah dipesan (PR berjalan) — dicocokkan lewat originLabel/nomor part. */
export type OpenRequestInfo = { partCode: string; number: string; neededBy: string };

export function PurchaseRequestDialog({
  open,
  needs,
  openRequests,
  onClose,
}: {
  open: boolean;
  needs: MaterialNeed[];
  openRequests: OpenRequestInfo[];
  onClose: () => void;
}) {
  const { t } = useTranslation("ppic");
  const save = useRequestPurchase();
  const [urgency, setUrgency] = useState<Urgency>("medium");
  const [qty, setQty] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setUrgency("medium");
    setQty(Object.fromEntries(needs.map((n) => [n.partId, n.suggested])));
  }, [open, needs]);

  const orderedOf = (partCode: string) => openRequests.find((r) => r.partCode === partCode);
  const totalValue = needs.reduce((sum, n) => sum + Number(n.lastBuyPrice) * Number(qty[n.partId] ?? n.suggested), 0);
  const anyQty = needs.some((n) => Number(qty[n.partId] ?? 0) > 0);
  const error = save.error as ApiError | Error | null;

  return (
    <DetailModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("prPreview.title")}
      description={t("prPreview.description", { count: needs.length })}
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {t("prPreview.estimate")}: <Money value={String(Math.round(totalValue))} weight="medium" />
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>
              {t("bon.close")}
            </Button>
            <Button
              size="sm"
              disabled={!anyQty || save.isPending}
              onClick={() =>
                save.mutate(
                  {
                    lines: needs
                      .filter((n) => Number(qty[n.partId] ?? 0) > 0)
                      .map((n) => ({ partCode: n.partCode, qty: String(qty[n.partId]) })),
                    urgency,
                  },
                  {
                    onSuccess: (res) => {
                      toast.success(t("needs.toast", { number: res.number }));
                      onClose();
                    },
                  },
                )
              }
            >
              <ShoppingCart /> {t("prPreview.submit")}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? <MessageStrip tone="danger">{error.message}</MessageStrip> : null}

        {/* Pilih urgensi */}
        <div>
          <p className="mb-2 text-sm font-medium">{t("prPreview.urgencyTitle")}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {URGENCIES.map((u) => {
              const meta = URGENCY_META[u];
              const Icon = meta.icon;
              const active = urgency === u;
              return (
                <button
                  key={u}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setUrgency(u)}
                  className={`flex items-start gap-2 rounded-[var(--radius-card)] border p-3 text-left transition-colors ${active ? "border-primary bg-primary/8 ring-1 ring-primary/25" : "border-border bg-surface hover:bg-interactive-hover"}`}
                >
                  <span className={`grid size-8 shrink-0 place-items-center rounded-[var(--radius-button)] ${active ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground"}`}>
                    <Icon size={16} weight="duotone" />
                  </span>
                  <span>
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {t(`prPreview.urgency.${u}`)}
                      <Badge variant={meta.tone} size="compact">{t("prPreview.days", { count: URGENCY_DAYS[u] })}</Badge>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{t(`prPreview.urgencyHint.${u}`)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Daftar material */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 pr-3 font-medium">{t("bon.columns.part")}</th>
                <th className="pb-2 pr-3 text-right font-medium">{t("goods.onHand")}</th>
                <th className="pb-2 pr-3 text-right font-medium">{t("goods.min")}</th>
                <th className="pb-2 pr-3 font-medium">{t("needs.reason")}</th>
                <th className="pb-2 pr-3 text-right font-medium">{t("needs.suggested")}</th>
                <th className="pb-2 pr-3 text-right font-medium">{t("prPreview.price")}</th>
                <th className="pb-2 text-right font-medium">{t("prPreview.qty")}</th>
              </tr>
            </thead>
            <tbody>
              {needs.map((n) => {
                const open = orderedOf(n.partCode);
                return (
                  <tr key={n.partId} className="border-t border-border align-middle">
                    <td className="py-2 pr-3">
                      <div className="flex flex-col">
                        <span className="font-medium">{n.partName}</span>
                        <span className="flex items-center gap-2">
                          <Code value={n.partCode} />
                          {open ? <Badge variant="info" size="compact">{t("prPreview.alreadyRequested", { number: open.number })}</Badge> : null}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={n.onHand} uom={n.uom} /></td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={n.minQty} uom={n.uom} /></td>
                    <td className="py-2 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {Number(n.woShortage) > 0 ? <Badge variant="warning" size="compact">{t("needs.fromWo", { qty: n.woShortage })}</Badge> : null}
                        {Number(n.belowMin) > 0 ? <Badge variant="danger" size="compact">{t("needs.belowMin", { qty: n.belowMin })}</Badge> : null}
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={n.suggested} uom={n.uom} /></td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Money value={n.lastBuyPrice} /></td>
                    <td className="py-2 text-right">
                      <input
                        aria-label={`${n.partCode} ${t("prPreview.qty")}`}
                        inputMode="decimal"
                        value={qty[n.partId] ?? ""}
                        onChange={(e) => setQty((cur) => ({ ...cur, [n.partId]: e.target.value.replace(",", ".") }))}
                        className="ml-auto h-[var(--control-h-sm)] w-24 rounded-[var(--radius-input)] border border-border bg-surface px-2 text-right text-sm tabular-nums"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <MessageStrip tone="info">{t("prPreview.hint")}</MessageStrip>
      </div>
    </DetailModal>
  );
}
