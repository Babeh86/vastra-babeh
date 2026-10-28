/** Rincian HPP dari Engineering, ditampilkan saat Sales menyusun quotation jalur Engineering. */
import { useTranslation } from "react-i18next";
import { INDIRECT_KEYS, laborAmount, percentOfDecimal, roundDecimal, subtractDecimal, sumDecimals, useFormatters } from "@ozwals/utils";
import { Money, Section, TotalsPanel, type TotalRow } from "@ozwals/ui";
import { partQueries } from "@/features/master/master.api";
import type { Estimate } from "../sales.api";

export function HppReference({ estimate, requestNumber }: { estimate: Estimate; requestNumber?: string }) {
  const { t } = useTranslation("sales");
  const { formatDate, formatTime } = useFormatters();
  const parts = partQueries.useLookup().data?.rows ?? [];
  const partName = (id: string) => {
    const part = parts.find((p) => p.id === id);
    return part ? `${part.code} — ${part.name}` : id;
  };

  const laborTotal = sumDecimals(estimate.labor.map((l) => laborAmount(l))) ?? "0";
  const consumableTotal = sumDecimals(estimate.consumable.map((c) => roundDecimal(c.amount, 0) ?? "0")) ?? "0";
  const materialTotal = subtractDecimal(estimate.total1, sumDecimals([laborTotal, consumableTotal]) ?? "0") ?? "0";

  const rows: TotalRow[] = [
    { id: "material", label: t("hpp.material"), value: materialTotal },
    { id: "labor", label: t("hpp.labor"), value: laborTotal },
    { id: "consumable", label: t("hpp.consumable"), value: consumableTotal },
    { id: "total1", label: t("hpp.total1"), value: estimate.total1, divider: true },
    ...INDIRECT_KEYS.map((k) => ({
      id: k,
      label: `${t(`hpp.${k}`)} ${Number(estimate.indirect[k] || 0)}%`,
      value: roundDecimal(percentOfDecimal(estimate.total1, estimate.indirect[k] || "0") ?? "0", 0) ?? "0",
    })),
    { id: "total2", label: t("hpp.total2"), value: estimate.total2, divider: true },
    { id: "hpp", label: t("hpp.hpp"), value: estimate.hpp, emphasis: true, divider: true },
    { id: "hppUnit", label: t("hpp.hppPerUnit"), value: estimate.hppPerUnit },
  ];

  return (
    <Section id="hpp" title={t("hpp.title")}>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">{t("hpp.hint")}</p>

          {estimate.material.length ? (
            <div>
              <h4 className="mb-1 font-medium">{t("hpp.material")}</h4>
              <ul className="space-y-0.5 text-muted-foreground">
                {estimate.material.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3">
                    <span className="truncate">{partName(m.partId)}</span>
                    <span className="shrink-0 tabular-nums">× {m.qty}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {estimate.labor.length ? (
            <div>
              <h4 className="mb-1 font-medium">{t("hpp.labor")}</h4>
              <ul className="space-y-0.5 text-muted-foreground">
                {estimate.labor.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3">
                    <span className="truncate">{l.desc}</span>
                    <span className="shrink-0 tabular-nums">
                      {l.people} × {l.hours} × <Money value={l.rate} inline />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {estimate.consumable.length ? (
            <div>
              <h4 className="mb-1 font-medium">{t("hpp.consumable")}</h4>
              <ul className="space-y-0.5 text-muted-foreground">
                {estimate.consumable.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="truncate">{c.desc}</span>
                    <span className="shrink-0 tabular-nums">
                      <Money value={c.amount} inline />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            {requestNumber ? `${t("hpp.request", { number: requestNumber })} · ` : ""}
            {t("hpp.by", { name: estimate.by, date: `${formatDate(estimate.at)} ${formatTime(estimate.at)}` })}
          </p>
          {estimate.note ? <p className="text-xs text-muted-foreground">{t("hpp.note", { note: estimate.note })}</p> : null}
        </div>

        <TotalsPanel rows={rows} currency="IDR" width="fill" />
      </div>
    </Section>
  );
}
