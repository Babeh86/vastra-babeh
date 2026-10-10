/**
 * @floorplan P-01 — Overview: the state of things, then doors into them.
 * @reference /design/floorplans/overview
 *
 * Dashboard per peran (011): kartu "perlu tindakan" di atas, grafik garis di bawah,
 * semua kartu bisa diklik ke daftar/dokumen terkait.
 */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { useAuth } from "@ozwals/auth";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Money,
  PageShell,
  StatCard,
  Surface,
  type ChartConfig,
} from "@ozwals/ui";
import { useDashboard, type DashboardKpi } from "../dashboard.api";

const SERIES_COLOR: Record<string, string> = {
  sales: "var(--chart-1)",
  cash: "var(--chart-2)",
  production: "var(--chart-3)",
};

export function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const { user } = useAuth();
  const query = useDashboard();
  const data = query.data;

  const config = useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {};
    for (const s of data?.series ?? [])
      cfg[s.id] = { label: t(`series.${s.id}`), color: SERIES_COLOR[s.id] ?? "var(--chart-1)" };
    return cfg;
  }, [data?.series, t]);

  const value = (k: DashboardKpi) =>
    k.format === "money" ? (
      <Money value={k.value} align="start" />
    ) : k.format === "percent" ? (
      `${k.value}%`
    ) : (
      k.value
    );

  return (
    <PageShell variant="detail" title={t("title", { name: user?.name ?? "" })}>
      <div className="space-y-6">
        {(data?.kpis.length ?? 0) > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data?.kpis.map((k) => (
              <StatCard
                key={k.id}
                label={t(`kpi.${k.id}`)}
                value={value(k)}
                tone={k.tone}
                size="display"
                to={k.href}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("emptyKpis")}</p>
        )}

        {(data?.series.length ?? 0) > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {data?.series.map((s) => (
              <Surface key={s.id} className="space-y-3">
                <h3 className="font-medium">{t(`series.${s.id}`)}</h3>
                <ChartContainer config={config} className="aspect-auto h-56 w-full">
                  <LineChart data={s.points} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={64}
                      tickFormatter={(v: number) =>
                        s.id === "production" ? String(v) : `${Math.round(v / 1_000_000)}jt`
                      }
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      dataKey="valueCount"
                      type="monotone"
                      stroke={`var(--color-${s.id})`}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ChartContainer>
              </Surface>
            ))}
          </div>
        ) : null}
      </div>
    </PageShell>
  );
}
