import { useTranslation } from "react-i18next";
import { useState } from "react";
import { CaretDown, CaretRight, CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";

export type BomNode = {
  id: string;
  code: string;
  name: string;
  /** Per one parent unit. */
  qtyPer: number;
  uom: string;
  /** "make" = produced in-house (fabrication / sub-assembly), "buy" = purchased. */
  source: "make" | "buy";
  /** On hand, for availability. Omit to hide the availability column. */
  available?: number;
  children?: BomNode[];
};

function Availability({ need, available }: { need: number; available?: number }) {
  if (available === undefined) return null;
  const ok = available >= need;
  const partial = !ok && available > 0;
  const Icon = ok ? CheckCircle : partial ? WarningCircle : XCircle;
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", ok ? "text-success" : partial ? "text-warning" : "text-danger")}>
      <Icon className="size-4" weight="fill" />
      {available}
    </span>
  );
}

/**
 * Exploded, multi-level bill of materials for a quantity to build. Each row
 * shows the requirement (qtyPer × parent requirement) against stock, so a
 * planner sees at once which component blocks the order.
 */
export function BomTree({ root, buildQty = 1, defaultDepth = 1, className }: { root: BomNode; buildQty?: number; defaultDepth?: number; className?: string }) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState<Set<string>>(() => {
    const ids = new Set<string>();
    const walk = (n: BomNode, d: number) => {
      if (d < defaultDepth) {
        ids.add(n.id);
        n.children?.forEach((c) => walk(c, d + 1));
      }
    };
    walk(root, 0);
    return ids;
  });
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const rows: { node: BomNode; depth: number; need: number }[] = [];
  const walk = (n: BomNode, depth: number, need: number) => {
    rows.push({ node: n, depth, need });
    if (open.has(n.id)) n.children?.forEach((c) => walk(c, depth + 1, need * c.qtyPer));
  };
  walk(root, 0, buildQty);
  const showAvail = rows.some((r) => r.node.available !== undefined);

  return (
    <div className={cn("overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface", className)}>
      <table className="w-full text-sm">
        <thead className="bg-surface-muted text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">{t("ui.bom.component")}</th>
            <th className="px-3 py-2 text-left font-medium">{t("ui.bom.source")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("ui.bom.perUnit")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("ui.bom.requirement")}</th>
            {showAvail ? <th className="px-3 py-2 text-right font-medium">{t("ui.bom.stock")}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ node, depth, need }) => {
            const has = !!node.children?.length;
            return (
              <tr key={`${node.id}-${depth}`} className="border-t border-border">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1" style={{ paddingLeft: depth * 20 }}>
                    {has ? (
                      <button type="button" aria-label={open.has(node.id) ? t("ui.bom.collapse") : t("ui.bom.expand")} onClick={() => toggle(node.id)} className="text-muted-foreground hover:text-foreground">
                        {open.has(node.id) ? <CaretDown className="size-4" /> : <CaretRight className="size-4" />}
                      </button>
                    ) : (
                      <span className="w-4" />
                    )}
                    <span className="font-mono text-xs text-muted-foreground">{node.code}</span>
                    <span className={cn("ml-1", depth === 0 && "font-semibold")}>{node.name}</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <span className={cn("rounded px-1.5 py-0.5 text-xs", node.source === "make" ? "bg-info/12 text-info" : "bg-surface-muted text-muted-foreground")}>
                    {t(`ui.bom.${node.source}`)}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {depth === 0 ? "—" : node.qtyPer} {depth === 0 ? "" : node.uom}
                </td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">
                  {need} {node.uom}
                </td>
                {showAvail ? (
                  <td className="px-3 py-2 text-right">
                    <Availability need={need} available={node.available} />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
