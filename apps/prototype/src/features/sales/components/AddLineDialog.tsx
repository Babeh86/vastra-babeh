/** Tambah baris part atau jasa ke penawaran: cari, lihat harga & stok per cabang, isi qty. */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, Money, SearchableSelect } from "@ozwals/ui";
import { DetailModal } from "@ozwals/platform-ui";
import { partQueries, referenceQueries, serviceQueries } from "@/features/master/master.api";
import { useSellableStock } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";

export type PickedLine = { type: "part" | "service"; refId: string; name: string; uom: string; qty: string; unitPrice: string };

export function AddLineDialog({ mode, onClose, onAdd }: { mode: "part" | "service" | null; onClose: () => void; onAdd: (line: PickedLine) => void }) {
  const { t } = useTranslation("sales");
  const refs = useWarehouseRefs();
  const partRows = partQueries.useLookup().data?.rows;
  const serviceRows = serviceQueries.useLookup().data?.rows;
  const uomRows = referenceQueries.uom.useLookup().data?.rows;
  const stock = useSellableStock().data;
  const [refId, setRefId] = useState("");
  const [qty, setQty] = useState("1");

  const uomOf = (id: string) => uomRows?.find((u) => u.id === id)?.code ?? "PCS";
  const options = useMemo(() => {
    const list = mode === "part" ? (partRows ?? []).filter((p) => p.status === "aktif") : (serviceRows ?? []).filter((x) => x.status === "aktif");
    return list.map((x) => ({ value: x.id, label: `${x.code} — ${x.name}`, searchText: `${x.code} ${x.name}` }));
  }, [mode, partRows, serviceRows]);

  const part = mode === "part" ? partRows?.find((p) => p.id === refId) : undefined;
  const service = mode === "service" ? serviceRows?.find((x) => x.id === refId) : undefined;
  const price = part?.sellPrice ?? service?.price;
  const validQty = /^\d+(\.\d+)?$/.test(qty) && Number(qty) > 0;

  const close = () => {
    setRefId("");
    setQty("1");
    onClose();
  };
  const add = () => {
    const item = part ?? service;
    if (!item || !price || !validQty) return;
    onAdd({ type: mode!, refId: item.id, name: item.name, uom: uomOf(item.uomId), qty, unitPrice: price });
    close();
  };

  return (
    <DetailModal
      open={mode !== null}
      onOpenChange={(o) => !o && close()}
      title={mode === "part" ? t("editor.addPart") : t("editor.addService")}
      size="md"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={close}>
            {t("cancel")}
          </Button>
          <Button size="sm" onClick={add} disabled={!refId || !price || !validQty}>
            {t("editor.add")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <SearchableSelect value={refId} onChange={setRefId} options={options} placeholder={t("editor.pick")} searchPlaceholder={t("editor.search")} emptyMessage={t("editor.noResult")} />
        {refId ? (
          <div className="rounded-[var(--radius-card)] border border-border p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("editor.sellPrice")}</span>
              {price ? <Money value={price} inline weight="medium" /> : <span className="text-danger">{t("editor.noSellPrice")}</span>}
            </div>
            {part ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {refs.branches.map((b) => {
                  const q = stock?.get(part.id)?.get(b.id) ?? 0;
                  return (
                    <div key={b.id} className="rounded-[var(--radius-input)] bg-muted/50 px-2 py-1.5 text-center">
                      <div className="text-xs text-muted-foreground">{b.code}</div>
                      <div className={q > 0 ? "font-medium" : "text-muted-foreground"}>{q > 0 ? `${q} ${uomOf(part.uomId)}` : "—"}</div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
        <label className="block text-sm">
          <span className="mb-2 block font-medium">{t("editor.qty")}</span>
          <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(",", "."))} className={validQty ? "" : "border-danger"} />
        </label>
      </div>
    </DetailModal>
  );
}
