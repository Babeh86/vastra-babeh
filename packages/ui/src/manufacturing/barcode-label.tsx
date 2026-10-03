import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState, type ReactNode } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { Printer } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";

/** Code128 barcode as SVG. */
export function Barcode({ value, height = 48, showText = true, className }: { value: string; height?: number; showText?: boolean; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, value, { format: "CODE128", height, displayValue: showText, margin: 0, fontSize: 12, background: "transparent" });
    } catch {
      // invalid value for the symbology — render nothing rather than crash the label
    }
  }, [value, height, showText]);
  return <svg ref={ref} className={className} />;
}

/** QR code as SVG. Encode a URL to make the label scannable by any phone. */
export function QrCode({ value, size = 96, className }: { value: string; size?: number; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    void QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then((s) => alive && setSvg(s));
    return () => {
      alive = false;
    };
  }, [value]);
  return <div className={className} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export type LabelField = { label: string; value: ReactNode };

/**
 * Printable identification label — finished goods, lot, pallet, part. Black on
 * white whatever the theme, sized in millimetres for label printers.
 * `printable` adds a Print button that prints only the label.
 */
export function ProductLabel({
  title,
  code,
  qrValue,
  fields,
  footer,
  widthMm = 100,
  heightMm = 60,
  printable = true,
  className,
}: {
  title: string;
  /** Goes into the Code128 barcode. */
  code: string;
  /** Defaults to `code`. Use a URL for traceability pages. */
  qrValue?: string;
  fields: LabelField[];
  footer?: ReactNode;
  widthMm?: number;
  heightMm?: number;
  printable?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const ref = useRef<HTMLDivElement>(null);

  const print = () => {
    const node = ref.current;
    if (!node) return;
    const w = window.open("", "_blank", "width=600,height=400");
    if (!w) return;
    w.document.write(
      `<html><head><title>${code}</title><style>@page{size:${widthMm}mm ${heightMm}mm;margin:0}body{margin:0;font-family:system-ui,sans-serif}</style></head><body>${node.outerHTML}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
    w.close();
  };

  return (
    <div className={cn("inline-flex flex-col gap-2", className)}>
      <div
        ref={ref}
        style={{ width: `${widthMm}mm`, height: `${heightMm}mm`, boxSizing: "border-box", padding: "3mm", background: "#fff", color: "#000", border: "1px solid #000", display: "flex", flexDirection: "column", gap: "1.5mm", fontSize: "9pt" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: "2mm" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: "11pt", lineHeight: 1.2 }}>{title}</div>
            <table style={{ borderCollapse: "collapse", marginTop: "1mm" }}>
              <tbody>
                {fields.map((f) => (
                  <tr key={f.label}>
                    <td style={{ paddingRight: "2mm", color: "#444", whiteSpace: "nowrap" }}>{f.label}</td>
                    <td style={{ fontWeight: 600 }}>{f.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <QrCode value={qrValue ?? code} size={72} />
        </div>
        <div style={{ marginTop: "auto" }}>
          <Barcode value={code} height={36} className="max-w-full" />
          {footer ? <div style={{ fontSize: "7pt", color: "#444" }}>{footer}</div> : null}
        </div>
      </div>
      {printable ? (
        <Button type="button" size="sm" variant="outline" onClick={print} className="self-start">
          <Printer /> {t("ui.label.print")}
        </Button>
      ) : null}
    </div>
  );
}
