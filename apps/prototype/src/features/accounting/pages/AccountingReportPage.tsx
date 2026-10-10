/**
 * @floorplan P-06 — Analytical report: a measure over a dimension.
 * @reference /design/floorplans/analytical-report
 *
 * Accounting — Laporan Besar: uang masuk/keluar, penjualan, laba. Bukan jurnal penuh.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Bank, ChartLine, Coins, TrendUp, Wallet } from "@phosphor-icons/react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  DataTable,
  Money,
  PageShell,
  Surface,
  type ChartConfig,
  type DataTableColumn,
} from "@ozwals/ui";
import { useReport, type ReportSummary } from "../accounting.api";

type Row = ReportSummary["monthly"][number];

const PERIODS = ["ytd", "6m", "12m"] as const;

export function AccountingReportPage() {
  const { t } = useTranslation("accounting");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("ytd");
  const query = useReport(period);
  const report = query.data;
  const rows = report?.monthly ?? [];
  const chartRows = rows.map((r) => ({
    month: r.month,
    cashIn: Number(r.cashIn),
    cashOut: Number(r.cashOut),
    profit: Number(r.profit),
  }));

  const config = {
    cashIn: { label: t("report.cashIn"), color: "var(--chart-1)" },
    cashOut: { label: t("report.cashOut"), color: "var(--chart-4)" },
    profit: { label: t("report.profit"), color: "var(--chart-2)" },
  } satisfies ChartConfig;

  const columns: DataTableColumn<Row>[] = [
    { id: "month", header: t("report.month"), cell: ({ row }) => row.original.month },
    {
      id: "cashIn",
      header: t("report.cashIn"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.cashIn} />,
    },
    {
      id: "cashOut",
      header: t("report.cashOut"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.cashOut} />,
    },
    {
      id: "sales",
      header: t("report.sales"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.sales} />,
    },
    {
      id: "profit",
      header: t("report.profit"),
      meta: { align: "end" },
      cell: ({ row }) => <Money value={row.original.profit} weight="medium" />,
    },
  ];

  return (
    <PageShell
      title={t("report.title")}
      action={
        <select
          aria-label={t("report.period")}
          value={period}
          onChange={(e) => setPeriod(e.target.value as (typeof PERIODS)[number])}
          className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
        >
          {PERIODS.map((p) => (
            <option key={p} value={p}>
              {t(`report.periods.${p}`)}
            </option>
          ))}
        </select>
      }
      cards={[
        {
          label: t("report.cashIn"),
          value: report ? <Money value={report.cashIn} /> : "—",
          icon: Bank,
          tone: "success",
        },
        {
          label: t("report.cashOut"),
          value: report ? <Money value={report.cashOut} /> : "—",
          icon: Wallet,
          tone: "danger",
        },
        {
          label: t("report.sales"),
          value: report ? <Money value={report.sales} /> : "—",
          icon: Coins,
          tone: "info",
        },
        {
          label: t("report.profit"),
          value: report ? <Money value={report.profit} /> : "—",
          icon: TrendUp,
          tone: "success",
        },
      ]}
    >
      <div className="space-y-5">
        <Surface className="space-y-3">
          <div className="flex items-center gap-2">
            <ChartLine className="text-muted-foreground" />
            <h3 className="font-medium">{t("report.trend")}</h3>
          </div>
          <ChartContainer config={config} className="aspect-auto h-72 w-full">
            <LineChart data={chartRows} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={64}
                tickFormatter={(v: number) => `${Math.round(v / 1_000_000)}jt`}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                dataKey="cashIn"
                type="monotone"
                stroke="var(--color-cashIn)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                dataKey="cashOut"
                type="monotone"
                stroke="var(--color-cashOut)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                dataKey="profit"
                type="monotone"
                stroke="var(--color-profit)"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ChartContainer>
        </Surface>

        <Surface padding="none">
          <DataTable
            columns={columns}
            data={rows}
            getRowId={(row) => row.month}
            bordered={false}
            labels={{
              noRecordsTitle: t("report.empty"),
              noRecordsDescription: t("report.emptyHint"),
            }}
          />
        </Surface>
      </div>
    </PageShell>
  );
}
