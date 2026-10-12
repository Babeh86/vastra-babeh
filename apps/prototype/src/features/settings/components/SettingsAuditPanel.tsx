/**
 * Panel "Riwayat perubahan" pengaturan: siapa, kapan, dan field yang berubah (nilai lama → baru).
 * Hanya Superadmin (audit butuh `settings.config.manage`). Menampilkan 20 entri terakhir per bagian
 * dengan tombol "lihat semua".
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import { Button, DateValue } from "@ozwals/ui";
import { EmptyState } from "@ozwals/platform-ui";
import { useSettingsAudit } from "../settings.api";

export function SettingsAuditPanel({ section }: { section: string }) {
  const { t } = useTranslation("settings");
  const [showAll, setShowAll] = useState(false);
  const query = useSettingsAudit(section);
  const all = query.data ?? [];
  const shown = showAll ? all : all.slice(0, 20);

  return (
    <section className="mt-8 border-t border-border pt-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClockCounterClockwise className="text-muted-foreground" />
          <h3 className="font-medium">{t("audit.title")}</h3>
        </div>
        {all.length > 20 && !showAll ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowAll(true)}>
            {t("audit.showAll", { count: all.length })}
          </Button>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <EmptyState title={t("audit.empty")} description={t("audit.emptyHint")} />
      ) : (
        <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border">
          {shown.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                <span className="font-medium text-foreground">{entry.userName}</span>
                <DateValue value={entry.at} kind="instant" />
              </div>
              <ul className="space-y-0.5">
                {entry.changes.map((c, i) => (
                  <li key={`${entry.id}-${i}`} className="font-mono text-xs">
                    <span className="text-muted-foreground">{c.field}:</span> <span className="text-danger">{c.before || "—"}</span> →{" "}
                    <span className="text-success">{c.after || "—"}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
