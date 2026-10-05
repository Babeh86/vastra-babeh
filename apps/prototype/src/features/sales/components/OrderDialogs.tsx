/**
 * Dialog alur SO & pengiriman: konfirmasi SO (PO sesuai? + cek stok), buat surat jalan,
 * bukti terima, buat retur.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowsLeftRight, Check, X } from "@phosphor-icons/react";
import { Button, Input, Qty, Textarea } from "@ozwals/ui";
import { DetailModal, FormModal, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { useOrderStock, useReturnable, type Delivery, type FileRef, type ReturnReason, type SalesOrder } from "../orders.api";

const fe = (error: unknown, field: string) => (error instanceof ApiError ? error.fieldErrors?.[field]?.[0] : undefined);
const general = (error: unknown) => (error && !(error instanceof ApiError && error.fieldErrors) ? (error as Error).message : null);
const isQty = (v: string) => v === "" || /^\d+(\.\d+)?$/.test(v);

function Err({ text }: { text?: string }) {
  return text ? <span className="mt-1 block text-xs text-danger">{text}</span> : null;
}

/** "PO & quotation sesuai?" — jalur Customer menampilkan cek stok cabang dan pintasan minta transfer. */
export function ConfirmOrderDialog({ so, open, onClose, onConfirm, pending, error }: { so: SalesOrder; open: boolean; onClose: () => void; onConfirm: (matches: boolean, note?: string) => void; pending: boolean; error: unknown }) {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const stock = useOrderStock(so.id, open && so.kind === "customer").data;
  const [mismatch, setMismatch] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    if (open) {
      setMismatch(false);
      setNote("");
    }
  }, [open]);
  const short = (stock ?? []).filter((s) => s.short);

  return (
    <DetailModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("order.confirm.title")}
      description={t("order.confirm.question", { po: so.po.number, quotation: so.quotationNumber ?? so.replacementOf ?? "—" })}
      size="lg"
      footer={
        mismatch ? (
          <div className="flex w-full justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setMismatch(false)}>
              {t("back")}
            </Button>
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => onConfirm(false, note)}>
              {t("order.confirm.cancelSo")}
            </Button>
          </div>
        ) : (
          <div className="flex w-full justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setMismatch(true)}>
              <X />
              {t("order.confirm.no")}
            </Button>
            <Button size="sm" disabled={pending} onClick={() => onConfirm(true)}>
              <Check />
              {so.kind === "engineering" ? t("order.confirm.yesPpic") : t("order.confirm.yes")}
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4 text-sm">
        {general(error) ? <MessageStrip tone="danger">{general(error)}</MessageStrip> : null}
        {mismatch ? (
          <>
            <MessageStrip tone="warning">{t("order.confirm.noHint")}</MessageStrip>
            <label className="block">
              <span className="mb-2 block font-medium">{t("order.confirm.noNote")}</span>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("order.confirm.noPlaceholder")} />
            </label>
          </>
        ) : so.kind === "engineering" ? (
          <MessageStrip tone="info">{t("order.confirm.ppicHint")}</MessageStrip>
        ) : (
          <>
            <p className="font-medium">{t("order.confirm.stockTitle")}</p>
            {!stock ? (
              <p className="text-muted-foreground">{t("loading")}</p>
            ) : short.length === 0 ? (
              <MessageStrip tone="success">{t("order.confirm.stockOk")}</MessageStrip>
            ) : (
              <>
                <MessageStrip tone="warning">{t("order.confirm.stockShort", { count: short.length })}</MessageStrip>
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 font-medium">{t("editor.item")}</th>
                      <th className="pb-2 text-right font-medium">{t("order.confirm.needed")}</th>
                      <th className="pb-2 text-right font-medium">{t("order.confirm.available")}</th>
                      <th className="pb-2 font-medium">{t("order.confirm.otherBranches")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {short.map((s) => (
                      <tr key={s.lineId} className="border-t border-border align-top">
                        <td className="py-2">{s.name}</td>
                        <td className="py-2 text-right">
                          <Qty value={s.needed} uom={s.uom} />
                        </td>
                        <td className="py-2 text-right">
                          <Qty value={s.available} tone="danger" />
                        </td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1">
                            {s.others
                              .filter((o) => Number(o.qty) > 0)
                              .map((o) => (
                                <Button key={o.branchId} size="sm" variant="outline" onClick={() => navigate(`/warehouse/transfers?new=1&from=${o.branchId}&part=${s.partId}`)}>
                                  <ArrowsLeftRight />
                                  {o.code} ({Number(o.qty)})
                                </Button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-muted-foreground">{t("order.confirm.partialHint")}</p>
              </>
            )}
          </>
        )}
      </div>
    </DetailModal>
  );
}

/** Buat surat jalan dari sisa SO (baris jasa tidak ikut). */
export function DeliveryFormModal({ so, open, onClose, onSubmit, pending, error }: { so: SalesOrder; open: boolean; onClose: () => void; onSubmit: (body: { lines: { lineId: string; qty: string }[]; shipTo: string; note: string }) => void; pending: boolean; error: unknown }) {
  const { t } = useTranslation("sales");
  const lines = so.lines.filter((l) => l.type !== "service" && Number(l.remaining) > 0);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [shipTo, setShipTo] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (open) {
      setQty(Object.fromEntries(lines.map((l) => [l.id, String(Number(l.remaining))])));
      setShipTo("");
      setNote("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset saat dibuka
  }, [open]);
  const invalid = Object.values(qty).some((v) => !isQty(v));
  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("delivery.new")}
      description={t("delivery.newHint", { so: so.number })}
      submitLabel={t("delivery.create")}
      submitDisabled={invalid}
      isSubmitting={pending}
      size="lg"
      onSubmit={() => onSubmit({ lines: Object.entries(qty).map(([lineId, q]) => ({ lineId, qty: q })), shipTo, note })}
    >
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      {fe(error, "lines") ? <MessageStrip className="mb-3" tone="danger">{fe(error, "lines")}</MessageStrip> : null}
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr>
            <th className="pb-2 font-medium">{t("editor.item")}</th>
            <th className="pb-2 text-right font-medium">{t("order.columns.remaining")}</th>
            <th className="pb-2 text-right font-medium">{t("delivery.qtyToShip")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={l.id} className="border-t border-border">
              <td className="py-2">{l.name}</td>
              <td className="py-2 text-right">
                <Qty value={l.remaining} uom={l.uom} />
              </td>
              <td className="py-2 text-right">
                <Input aria-label={t("delivery.qtyToShip")} inputMode="decimal" value={qty[l.id] ?? ""} onChange={(e) => setQty((c) => ({ ...c, [l.id]: e.target.value.replace(",", ".") }))} className={`ml-auto w-24 text-right ${isQty(qty[l.id] ?? "") ? "" : "border-danger"}`} />
                <Err text={fe(error, `lines.${i}.qty`)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block font-medium">{t("delivery.shipTo")}</span>
          <Textarea value={shipTo} onChange={(e) => setShipTo(e.target.value)} placeholder={t("delivery.shipToHint")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("terms.notes")}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}

/** Bukti terima: foto + nama penerima wajib. */
export function PodDialog({ open, onClose, onSubmit, pending, error }: { open: boolean; onClose: () => void; onSubmit: (body: { receiverName: string; receivedAt: string; photo: FileRef; note: string }) => void; pending: boolean; error: unknown }) {
  const { t } = useTranslation("sales");
  const [receiverName, setReceiverName] = useState("");
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [photo, setPhoto] = useState<(FileRef & { url?: string }) | null>(null);
  const [note, setNote] = useState("");
  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("delivery.pod.title")}
      description={t("delivery.pod.description")}
      submitLabel={t("delivery.pod.submit")}
      isSubmitting={pending}
      size="md"
      onSubmit={() => onSubmit({ receiverName, receivedAt: new Date(receivedAt).toISOString(), photo: photo ? { name: photo.name, size: photo.size, type: photo.type } : { name: "", size: 0, type: "" }, note })}
    >
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      <div className="space-y-4 text-sm">
        <label className="block">
          <span className="mb-2 block font-medium">{t("delivery.pod.photo")}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPhoto(f ? { name: f.name, size: f.size, type: f.type, url: URL.createObjectURL(f) } : null);
            }}
            className="block w-full"
          />
          {photo?.url ? <img src={photo.url} alt="" className="mt-2 h-32 rounded border border-border object-cover" /> : null}
          <Err text={fe(error, "photo")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("delivery.pod.receiver")}</span>
          <Input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} />
          <Err text={fe(error, "receiverName")} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("delivery.pod.receivedAt")}</span>
          <Input type="datetime-local" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{t("terms.notes")}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}

/** Retur dari satu surat jalan: qty ≤ terkirim − sudah diretur, alasan per baris. */
export function ReturnFormModal({ delivery, deliveries, open, onClose, onSubmit, pending, error }: {
  delivery?: Delivery;
  /** Pilihan SJ bila retur dibuat dari daftar retur. */
  deliveries?: Delivery[];
  open: boolean;
  onClose: () => void;
  onSubmit: (body: { deliveryId: string; lines: { lineId: string; qty: string; reason: ReturnReason }[]; note: string }) => void;
  pending: boolean;
  error: unknown;
}) {
  const { t } = useTranslation("sales");
  const [deliveryId, setDeliveryId] = useState(delivery?.id ?? "");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<Record<string, ReturnReason>>({});
  const [note, setNote] = useState("");
  const lines = useReturnable(open && deliveryId ? deliveryId : undefined).data ?? [];
  useEffect(() => {
    if (open) {
      setDeliveryId(delivery?.id ?? "");
      setQty({});
      setReason({});
      setNote("");
    }
  }, [open, delivery?.id]);
  return (
    <FormModal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("return.new")}
      description={t("return.newHint")}
      submitLabel={t("return.create")}
      isSubmitting={pending}
      size="lg"
      onSubmit={() =>
        onSubmit({
          deliveryId,
          lines: Object.entries(qty)
            .filter(([, q]) => q && Number(q) > 0)
            .map(([lineId, q]) => ({ lineId, qty: q, reason: reason[lineId] ?? ("" as ReturnReason) })),
          note,
        })
      }
    >
      {general(error) ? <MessageStrip className="mb-3" tone="danger">{general(error)}</MessageStrip> : null}
      {fe(error, "lines") ? <MessageStrip className="mb-3" tone="danger">{fe(error, "lines")}</MessageStrip> : null}
      <div className="space-y-4 text-sm">
        {!delivery ? (
          <label className="block">
            <span className="mb-2 block font-medium">{t("return.delivery")}</span>
            <select value={deliveryId} onChange={(e) => setDeliveryId(e.target.value)} className="h-[var(--control-h)] w-full rounded-[var(--radius-input)] border border-border bg-surface px-2">
              <option value="">{t("return.pickDelivery")}</option>
              {(deliveries ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.number} — {d.soNumber}
                </option>
              ))}
            </select>
            <Err text={fe(error, "deliveryId")} />
          </label>
        ) : null}
        {deliveryId ? (
          <table className="w-full">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2 font-medium">{t("editor.item")}</th>
                <th className="pb-2 text-right font-medium">{t("return.returnable")}</th>
                <th className="pb-2 text-right font-medium">{t("return.qty")}</th>
                <th className="pb-2 font-medium">{t("return.reason")}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => {
                const i = Object.keys(qty).filter((k) => qty[k] && Number(qty[k]) > 0).indexOf(l.soLineId);
                return (
                  <tr key={l.soLineId} className="border-t border-border align-top">
                    <td className="py-2">{l.name}</td>
                    <td className="py-2 text-right">
                      <Qty value={l.returnable} uom={l.uom} />
                    </td>
                    <td className="py-2 text-right">
                      <Input aria-label={t("return.qty")} inputMode="decimal" disabled={Number(l.returnable) <= 0} value={qty[l.soLineId] ?? ""} onChange={(e) => setQty((c) => ({ ...c, [l.soLineId]: e.target.value.replace(",", ".") }))} className="ml-auto w-20 text-right" />
                      {i >= 0 ? <Err text={fe(error, `lines.${i}.qty`)} /> : null}
                    </td>
                    <td className="py-2">
                      <select aria-label={t("return.reason")} value={reason[l.soLineId] ?? ""} onChange={(e) => setReason((c) => ({ ...c, [l.soLineId]: e.target.value as ReturnReason }))} className="h-[var(--control-h)] rounded-[var(--radius-input)] border border-border bg-surface px-2">
                        <option value="">—</option>
                        <option value="wrong_part">{t("return.reasons.wrong_part")}</option>
                        <option value="reject">{t("return.reasons.reject")}</option>
                      </select>
                      {i >= 0 ? <Err text={fe(error, `lines.${i}.reason`)} /> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
        <p className="text-xs text-muted-foreground">{t("return.reasonHint")}</p>
        <label className="block">
          <span className="mb-2 block font-medium">{t("terms.notes")}</span>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </FormModal>
  );
}
