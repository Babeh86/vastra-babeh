/**
 * @floorplan P-04
 * @reference /design/floorplans/object-page
 *
 * Batch & lot (manufaktur batch/process — contoh: cat epoxy untuk finishing
 * conveyor): resep berskala, batch record digital, lot dengan kedaluwarsa,
 * neraca yield, tren parameter proses, dan genealogi lot dua arah (recall).
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Card, ControlChart, ExpiryBadge, LotGenealogy, RecipeEditor, StatusBadge, WorkInstructionRunner, YieldBalance, type RecipeLine } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useBatches } from "../mfg.queries";

const TABS = ["recipe", "record", "lots", "trace"] as const;

export function BatchPage() {
  const { t } = useTranslation("mfg");
  const batches = useBatches();
  const [tab, setTab] = useState<(typeof TABS)[number]>("recipe");
  const [lines, setLines] = useState<RecipeLine[]>([]);
  const [size, setSize] = useState(500);

  useEffect(() => {
    if (batches.data) {
      setLines(batches.data.recipe.lines);
      setSize(batches.data.recipe.batchSize);
    }
  }, [batches.data]);

  if (batches.isPending) return <LoadingState variant="page" />;
  if (batches.isError || !batches.data) return <ErrorState title={t("batch.loadFailed")} />;
  const b = batches.data;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">{t("batch.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {b.recipe.code} · {b.recipe.name}
        </p>
      </div>

      <div className="flex gap-1 border-b border-border">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === id ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t(`batch.tabs.${id}`)}
          </button>
        ))}
      </div>

      {tab === "recipe" ? <RecipeEditor lines={lines} onChange={setLines} batchSize={size} onBatchSizeChange={setSize} batchUom={b.recipe.uom} /> : null}

      {tab === "record" ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t("batch.recordHint")}</p>
          <WorkInstructionRunner steps={b.batchRecord} onComplete={() => toast.success(t("batch.recordDone"))} />
        </div>
      ) : null}

      {tab === "lots" ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
              <table className="w-full text-sm">
                <thead className="bg-surface-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">{t("batch.cols.lot")}</th>
                    <th className="px-3 py-2 text-left font-medium">{t("batch.cols.item")}</th>
                    <th className="px-3 py-2 text-right font-medium">{t("batch.cols.qty")}</th>
                    <th className="px-3 py-2 text-left font-medium">{t("batch.cols.expiry")}</th>
                    <th className="px-3 py-2 text-left font-medium">{t("batch.cols.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {b.lots.map((l) => (
                    <tr key={l.lot} className="border-t border-border">
                      <td className="px-3 py-2 font-mono">{l.lot}</td>
                      <td className="px-3 py-2">{l.item}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{l.qty}</td>
                      <td className="px-3 py-2">
                        <ExpiryBadge expiresAt={l.expiresAt} />
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge label={t(`batch.lotStatus.${l.status}`)} tone={l.status === "tersedia" ? "success" : l.status === "karantina" ? "warning" : "danger"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Card className="space-y-2 p-4">
              <p className="text-sm font-medium">{b.parameter.name}</p>
              <ControlChart points={b.parameter.points} usl={b.parameter.usl} lsl={b.parameter.lsl} unit={b.parameter.unit} />
            </Card>
          </div>
          <YieldBalance input={b.yield.input} output={b.yield.output} losses={b.yield.losses} uom={b.yield.uom} />
        </div>
      ) : null}

      {tab === "trace" ? <LotGenealogy backward={b.genealogy.backward} forward={b.genealogy.forward} /> : null}
    </div>
  );
}
