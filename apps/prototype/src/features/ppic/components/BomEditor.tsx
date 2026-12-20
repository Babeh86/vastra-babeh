/** Editor BOM per Order Request — tambah/ubah/hapus baris, multi-UoM, simpan jadi revisi baru. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash } from "@phosphor-icons/react";
import { Button, Input, SearchableSelect, Select } from "@ozwals/ui";
import { MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { toast } from "sonner";
import { partQueries, referenceQueries } from "@/features/master/master.api";
import { useSaveBom, type BomLine, type OrderRequest } from "../ppic.api";

const cell = "py-1.5 pr-2 align-top";
const num = "text-right tabular-nums";

let seq = 0;
const newId = () => `bom-ui-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function BomEditor({ order, canWrite }: { order: OrderRequest; canWrite: boolean }) {
  const { t } = useTranslation("ppic");
  const parts = partQueries.useLookup().data?.rows ?? [];
  const uoms = referenceQueries.uom.useLookup().data?.rows ?? [];
  const save = useSaveBom();
  const [rows, setRows] = useState<BomLine[]>(order.bom);
  const errors = save.error instanceof ApiError ? (save.error.fieldErrors ?? {}) : {};
  const fe = (field: string) => errors[field]?.[0];

  const root = rows.find((r) => r.level === 0);
  const update = (id: string, patch: Partial<BomLine>) => setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: string) => {
    const kill = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const r of rows) {
        if (r.parentId && kill.has(r.parentId) && !kill.has(r.id)) {
          kill.add(r.id);
          changed = true;
        }
      }
    }
    setRows((cur) => cur.filter((r) => !kill.has(r.id)));
  };

  const blank = (level: 0 | 1 | 2, type: BomLine["type"], parentId?: string): BomLine => ({
    id: newId(),
    level,
    parentId,
    code: "",
    name: "",
    uom: "PCS",
    useFactor: "1",
    qtyPer: "1",
    type,
    scrapPct: "0",
    leadTimeDays: 0,
    onHand: "0",
    reserved: "0",
    shortage: "0",
    poLatest: null,
    gross: "0",
    net: "0",
    safetyStock: "0",
    minOrderQty: "1",
    orderQty: "0",
    daysToOrder: 0,
  });

  const addSub = () => root && setRows((cur) => [...cur, blank(1, "make", root.id)]);
  const addPart = (parent?: BomLine) => setRows((cur) => [...cur, blank(parent ? 2 : 1, "buy", parent?.id ?? root?.id)]);
  const pickPart = (row: BomLine, partId: string) => {
    const p = parts.find((x) => x.id === partId);
    if (!p) return;
    update(row.id, {
      partId: p.id,
      code: p.code,
      name: p.name,
      uom: uoms.find((u) => u.id === p.uomId)?.code ?? row.uom,
      useUomId: p.useUomId ?? p.uomId,
      useFactor: p.useFactor ?? "1",
      leadTimeDays: p.leadTimeDays,
    });
  };

  const l2 = rows.filter((r) => r.level === 2);
  const ordered = [
    ...rows.filter((r) => r.level === 0),
    ...rows.filter((r) => r.level === 1).flatMap((p) => [p, ...l2.filter((c) => c.parentId === p.id)]),
    ...l2.filter((c) => !rows.some((p) => p.id === c.parentId && p.level === 1)),
  ];
  const partOptions = parts
    .filter((p) => p.status === "aktif")
    .map((p) => ({ value: p.id, label: `${p.code} — ${p.name}`, searchText: `${p.code} ${p.name}` }));

  return (
    <div className="space-y-3">
      {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip tone="danger">{save.error.message}</MessageStrip> : null}
      {fe("lines") ? <MessageStrip tone="danger">{fe("lines")}</MessageStrip> : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t("bomEditor.hint", { revision: order.bomRevision })}</p>
        {canWrite ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={addSub} disabled={!root}>
              <Plus /> {t("bomEditor.addSub")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => addPart()} disabled={!root}>
              <Plus /> {t("bomEditor.addPart")}
            </Button>
            <Button type="button" size="sm" onClick={() => save.mutate({ id: order.id, body: { lines: ordered } }, { onSuccess: () => toast.success(t("bomEditor.saved")) })} disabled={save.isPending}>
              {t("bomEditor.save")}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="pb-2 pr-2 font-medium">{t("bom.name")}</th>
              <th className="pb-2 pr-2 font-medium">{t("bom.type")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("bom.qtyPer")}</th>
              <th className="pb-2 pr-2 font-medium">{t("bom.useUom")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("bom.factor")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("bom.scrap")}</th>
              <th className="pb-2 pr-2 text-right font-medium">{t("bom.leadTime")}</th>
              <th className="pb-2 text-right font-medium">{t("bom.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className={cell}>
                  <div style={{ paddingLeft: r.level * 18 }} className="flex items-center gap-2">
                    {r.level > 0 ? <span aria-hidden className="inline-block size-2 border-b border-l border-border" /> : null}
                    {r.type === "make" ? (
                      <Input aria-label={t("bom.name")} value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} placeholder={t("bomEditor.subName")} disabled={!canWrite} className={fe(`lines.${ordered.indexOf(r)}.name`) ? "border-danger" : undefined} />
                    ) : (
                      <SearchableSelect
                        value={r.partId ?? ""}
                        onChange={(v) => pickPart(r, v)}
                        options={partOptions}
                        placeholder={t("bomEditor.pickPart")}
                        searchPlaceholder={t("bomEditor.search")}
                        emptyMessage={t("bomEditor.noResult")}
                        disabled={!canWrite}
                      />
                    )}
                  </div>
                </td>
                <td className={cell}>
                  <Select aria-label={t("bom.type")} value={r.type} onChange={(e) => update(r.id, { type: e.target.value as BomLine["type"] })} disabled={!canWrite || r.level === 0}>
                    <option value="make">{t("bomType.make")}</option>
                    <option value="buy">{t("bomType.buy")}</option>
                    <option value="phantom">{t("bomType.phantom")}</option>
                  </Select>
                </td>
                <td className={cell}>
                  <Input aria-label={t("bom.qtyPer")} inputMode="decimal" value={r.qtyPer} onChange={(e) => update(r.id, { qtyPer: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`lines.${ordered.indexOf(r)}.qtyPer`) ? "border-danger" : ""}`} />
                </td>
                <td className={cell}>
                  <Select aria-label={t("bom.useUom")} value={r.useUomId ?? ""} onChange={(e) => update(r.id, { useUomId: e.target.value })} disabled={!canWrite}>
                    <option value="">{r.uom || "—"}</option>
                    {uoms.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.code}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className={cell}>
                  <Input aria-label={t("bom.factor")} inputMode="decimal" value={r.useFactor} onChange={(e) => update(r.id, { useFactor: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`lines.${ordered.indexOf(r)}.useFactor`) ? "border-danger" : ""}`} />
                </td>
                <td className={cell}>
                  <Input aria-label={t("bom.scrap")} inputMode="decimal" value={r.scrapPct} onChange={(e) => update(r.id, { scrapPct: e.target.value.replace(",", ".") })} disabled={!canWrite} className={`${num} ${fe(`lines.${ordered.indexOf(r)}.scrapPct`) ? "border-danger" : ""}`} />
                </td>
                <td className={cell}>
                  <Input aria-label={t("bom.leadTime")} inputMode="numeric" value={String(r.leadTimeDays)} onChange={(e) => update(r.id, { leadTimeDays: Number(e.target.value.replace(/\D/g, "")) || 0 })} disabled={!canWrite} className={num} />
                </td>
                <td className={`${cell} text-right`}>
                  {canWrite ? (
                    <div className="flex justify-end gap-1">
                      {r.level < 2 ? (
                        <Button type="button" size="icon-xs" variant="ghost" aria-label={t("bomEditor.addChild")} onClick={() => addPart(r)}>
                          <Plus />
                        </Button>
                      ) : null}
                      {r.level > 0 ? (
                        <Button type="button" size="icon-xs" variant="ghost" aria-label={t("bomEditor.remove")} onClick={() => remove(r.id)}>
                          <Trash />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
