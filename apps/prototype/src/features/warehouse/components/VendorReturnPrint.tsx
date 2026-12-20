/** Surat pengantar retur barang reject ke vendor (di dalam `PrintPreview`). */
import { useTranslation } from "react-i18next";
import { useFormatters } from "@ozwals/utils";
import type { VendorReturn } from "../warehouse.api";

export function VendorReturnPrint({ ret, branchName }: { ret: VendorReturn; branchName: string }) {
  const { t } = useTranslation("warehouse");
  const { formatDate } = useFormatters();
  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="text-xs uppercase text-muted-foreground">{t("vret.print.to")}</div>
          <div className="font-semibold">{ret.vendorName}</div>
          <div className="text-muted-foreground">{t("vret.print.po", { number: ret.poNumber })}</div>
          <div className="text-muted-foreground">{t("vret.print.gr", { number: ret.grNumber })}</div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold tracking-wide">{t("vret.print.title")}</h2>
          <div>{ret.number}</div>
          <div className="text-muted-foreground">{formatDate(ret.sentAt ?? ret.createdAt)}</div>
          <div className="text-muted-foreground">{t("vret.print.from", { branch: branchName })}</div>
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("vret.print.code")}</th>
            <th className="py-1 pr-2">{t("vret.print.material")}</th>
            <th className="py-1 pr-2 text-right">{t("vret.print.rejected")}</th>
            <th className="py-1 text-right">{t("vret.print.returned")}</th>
          </tr>
        </thead>
        <tbody>
          {ret.lines.map((l, i) => (
            <tr key={l.partCode} className="border-b border-border">
              <td className="py-1 pr-2">{i + 1}</td>
              <td className="py-1 pr-2 font-mono">{l.partCode}</td>
              <td className="py-1 pr-2">{l.partName}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{l.qtyRejected}</td>
              <td className="py-1 text-right tabular-nums">{l.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {ret.note ? <p className="text-xs">{ret.note}</p> : null}

      <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs">
        {(["warehouse", "driver", "vendor"] as const).map((k) => (
          <div key={k}>
            <div className="font-medium">{t(`vret.print.sign.${k}`)}</div>
            <div className="h-14" />
            <div className="border-t border-foreground pt-1">{k === "warehouse" ? ret.sentBy ?? ret.createdBy : t("vret.print.nameDate")}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
