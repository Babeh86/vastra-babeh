/** Analisa gambar → saran material (simulasi). Engineering centang lalu tambahkan ke perhitungan. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Checkbox, Qty } from "@ozwals/ui";
import { DetailModal, MessageStrip } from "@ozwals/platform-ui";
import { partQueries } from "@/features/master/master.api";
import { analyzeDrawing, type AnalyzeSuggestion } from "../engineering.api";

export function AnalyzeDialog({ estimateId, fileName, onClose, onAdd }: { estimateId: string; fileName: string | null; onClose: () => void; onAdd: (rows: { partId: string; qty: string }[]) => void }) {
  const { t } = useTranslation("engineering");
  const parts = partQueries.useLookup().data?.rows;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AnalyzeSuggestion[]>([]);
  const [picked, setPicked] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!fileName) return;
    setLoading(true);
    setError(null);
    analyzeDrawing(estimateId, fileName)
      .then((r) => {
        setSuggestions(r.suggestions);
        setPicked(Object.fromEntries(r.suggestions.map((_, i) => [i, true])));
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [estimateId, fileName]);

  const partOf = (id: string) => parts?.find((p) => p.id === id);
  const add = () => {
    onAdd(suggestions.filter((_, i) => picked[i]).map((sug) => ({ partId: sug.partId, qty: sug.qty })));
    onClose();
  };

  return (
    <DetailModal
      open={fileName !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t("analyze.title")}
      description={t("analyze.description", { file: fileName ?? "" })}
      size="md"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button size="sm" disabled={loading || !suggestions.some((_, i) => picked[i])} onClick={add}>
            {t("analyze.add")}
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <MessageStrip tone="info">{t("analyze.simulated")}</MessageStrip>
        {error ? <MessageStrip tone="danger">{error}</MessageStrip> : null}
        {loading ? (
          <p className="text-muted-foreground">{t("analyze.loading")}</p>
        ) : (
          <table className="w-full">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="pb-2" />
                <th className="pb-2 font-medium">{t("editor.part")}</th>
                <th className="pb-2 text-right font-medium">{t("editor.qty")}</th>
              </tr>
            </thead>
            <tbody>
              {suggestions.map((sug, i) => {
                const p = partOf(sug.partId);
                return (
                  <tr key={`${sug.partId}-${i}`} className="border-t border-border">
                    <td className="py-2">
                      <Checkbox checked={!!picked[i]} onCheckedChange={(v) => setPicked((c) => ({ ...c, [i]: v === true }))} />
                    </td>
                    <td className="py-2">
                      <span className="font-medium">{p?.name ?? sug.partId}</span>
                      <span className="block text-xs text-muted-foreground">{p?.code}</span>
                    </td>
                    <td className="py-2 text-right">
                      <Qty value={sug.qty} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </DetailModal>
  );
}
