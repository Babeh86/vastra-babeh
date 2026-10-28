/**
 * Dialog bon pengambilan bahan: PPIC memeriksa kebutuhan, stok gudang, dan kekurangan sebelum
 * mengirim bon. Bila ada yang tidak ready, PPIC bisa langsung mengajukan pembelian ke Purchasing.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { CheckCircle, Package, ShoppingCart, WarningCircle, XCircle } from "@phosphor-icons/react";
import { Badge, Button, Code, Input, Qty } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { useBonPreview, useCreateBon, type BonPreviewLine } from "../ppic.api";

const TONE: Record<BonPreviewLine["status"], "success" | "warning" | "danger"> = {
  ready: "success",
  partial: "warning",
  short: "danger",
};

export function BonDialog({
  woId,
  open,
  onClose,
}: {
  woId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const preview = useBonPreview(open ? woId : null);
  const create = useCreateBon();
  const [qty, setQty] = useState<Record<string, string>>({});

  const data = preview.data;

  useEffect(() => {
    if (!data) return;
    setQty(Object.fromEntries(data.lines.map((l) => [l.partCode, l.pickable])));
  }, [data]);

  const lines = useMemo(() => data?.lines ?? [], [data]);
  const toBuy = lines.filter((l) => l.status !== "ready" && Number(l.shortage) > 0);
  const submitted = create.isSuccess;

  const error = create.error as ApiError | Error | null;
  const message = error instanceof ApiError ? error.message : error ? error.message : null;

  return (
    <DetailModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("bon.title")}
      description={data ? `${data.woNumber} · ${data.orderNumber} · ${data.productName}` : undefined}
      size="xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {toBuy.length ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onClose();
                  navigate("/ppic/purchase-needs");
                }}
              >
                <ShoppingCart /> {t("bon.requestPurchase", { count: toBuy.length })}
              </Button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>
              {t("bon.close")}
            </Button>
            <Button
              size="sm"
              disabled={!data?.summary.canSubmit || create.isPending || submitted}
              onClick={() => {
                if (!data) return;
                const chosen = Object.entries(qty)
                  .filter(([, v]) => Number(v) > 0)
                  .map(([partCode, v]) => ({ partCode, qty: v }));
                create.mutate({ woId: data.woId, lines: chosen }, { onSuccess: () => { toast.success(t("bon.sent")); onClose(); } });
              }}
            >
              <Package /> {t("bon.submit")}
            </Button>
          </div>
        </div>
      }
    >
      {preview.isPending ? <p className="text-sm text-muted-foreground">{t("bon.loading")}</p> : null}
      {message ? <MessageStrip tone="danger">{message}</MessageStrip> : null}

      {data ? (
        <div className="space-y-4">
          {data.existingBon ? (
            <MessageStrip tone="warning">{t("bon.exists", { number: data.existingBon.number })}</MessageStrip>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label={t("bon.summary.total")} value={String(data.summary.lineCount)} html={<Package />} />
            <Stat label={t("bon.summary.ready")} value={String(data.summary.ready)} tone="success" html={<CheckCircle />} />
            <Stat label={t("bon.summary.partial")} value={String(data.summary.partial)} tone="warning" html={<WarningCircle />} />
            <Stat label={t("bon.summary.short")} value={String(data.summary.short)} tone="danger" html={<XCircle />} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 pr-3 font-medium">{t("bon.columns.part")}</th>
                  <th className="pb-2 pr-3 text-right font-medium">{t("bon.columns.needed")}</th>
                  <th className="pb-2 pr-3 text-right font-medium">{t("bon.columns.available")}</th>
                  <th className="pb-2 pr-3 text-right font-medium">{t("bon.columns.shortage")}</th>
                  <th className="pb-2 pr-3 font-medium">{t("bon.columns.state")}</th>
                  <th className="pb-2 text-right font-medium">{t("bon.columns.pick")}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.partCode} className="border-t border-border align-middle">
                    <td className="py-2 pr-3">
                      <div className="flex flex-col">
                        <span className="font-medium">{l.partName}</span>
                        <Code value={l.partCode} />
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.needed} uom={l.uom} /></td>
                    <td className="py-2 pr-3 text-right tabular-nums"><Qty value={l.available} uom={l.uom} /></td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {Number(l.shortage) > 0 ? <Qty value={l.shortage} uom={l.uom} tone="danger" weight="medium" /> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="py-2 pr-3"><Badge variant={TONE[l.status]}>{t(`bon.state.${l.status}`)}</Badge></td>
                    <td className="py-2 text-right">
                      <Input
                        aria-label={`${l.partCode} ${t("bon.columns.pick")}`}
                        inputMode="decimal"
                        value={qty[l.partCode] ?? "0"}
                        onChange={(e) => setQty((cur) => ({ ...cur, [l.partCode]: e.target.value.replace(",", ".") }))}
                        disabled={Number(l.pickable) <= 0}
                        className="ml-auto w-24 text-right tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {toBuy.length ? (
            <MessageStrip tone="warning">{t("bon.shortHint", { count: toBuy.length })}</MessageStrip>
          ) : (
            <MessageStrip tone="success">{t("bon.allReady")}</MessageStrip>
          )}
        </div>
      ) : null}
    </DetailModal>
  );
}

function Stat({ label, value, tone, html }: { label: string; value: string; tone?: "success" | "warning" | "danger"; html: React.ReactNode }) {
  const color =
    tone === "success"
      ? "text-success-on-tint bg-success/12"
      : tone === "warning"
        ? "text-warning-on-tint bg-warning/15"
        : tone === "danger"
          ? "text-danger-on-tint bg-danger/12"
          : "text-muted-foreground bg-surface-muted";
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-3">
      <span className={`grid size-8 place-items-center rounded-[var(--radius-button)] ${color}`}>{html}</span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}
