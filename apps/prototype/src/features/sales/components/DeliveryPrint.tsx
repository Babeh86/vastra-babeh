/** Isi surat jalan (di dalam `PrintPreview` yang memberi kop & nomor) — tanpa harga. */
import { useTranslation } from "react-i18next";
import { Qty } from "@ozwals/ui";
import { useFormatters } from "@ozwals/utils";
import type { Customer } from "@/features/master/master.api";
import type { Delivery } from "../orders.api";

export function DeliveryPrint({ d, customer, poNumber, branchName }: { d: Delivery; customer?: Customer; poNumber?: string; branchName: string }) {
  const { t } = useTranslation("sales");
  const { formatDate } = useFormatters();
  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-xs uppercase text-muted-foreground">{t("delivery.print.to")}</div>
          <div className="font-semibold">{customer?.name}</div>
          {customer?.contactName ? <div>{t("print.attn", { name: customer.contactName })}</div> : null}
          <div className="max-w-sm text-muted-foreground">{d.shipTo}</div>
          <div className="text-muted-foreground">{customer?.phone}</div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold tracking-wide">{t("delivery.print.title")}</h2>
          <div>{d.number}</div>
          <div className="text-muted-foreground">{formatDate(d.createdAt)}</div>
          <div className="text-muted-foreground">{t("delivery.print.refs", { so: d.soNumber, po: poNumber ?? "—" })}</div>
          <div className="text-muted-foreground">{t("delivery.print.from", { branch: branchName })}</div>
        </div>
      </div>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("print.item")}</th>
            <th className="py-1 pr-2 text-right">{t("print.qty")}</th>
            <th className="py-1">{t("delivery.print.check")}</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l, i) => (
            <tr key={l.soLineId} className="border-b border-border">
              <td className="py-1.5 pr-2">{i + 1}</td>
              <td className="py-1.5 pr-2">{l.name}</td>
              <td className="py-1.5 pr-2 text-right">
                <Qty value={l.qty} uom={l.uom} />
              </td>
              <td className="py-1.5">
                <span className="inline-block size-3 border border-foreground" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.note ? <p>{d.note}</p> : null}
      <p className="text-xs text-muted-foreground">{t("delivery.print.notice")}</p>
      <div className="grid grid-cols-3 gap-6 pt-8 text-center text-xs">
        {(["sender", "driver", "receiver"] as const).map((k) => (
          <div key={k}>
            <div className="font-medium">{t(`delivery.print.${k}`)}</div>
            <div className="h-16" />
            <div className="border-t border-foreground pt-1">{k === "receiver" && d.pod ? d.pod.receiverName : t("delivery.print.nameDate")}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
