/**
 * Preset rentang periode — implementasi `C-PeriodPicker` (D-05).
 *
 * LABEL DIOPER, TIDAK DIBACA SENDIRI
 * ---------------------------------------------------------------------------
 * Komponen bersama tidak boleh mengenal namespace satu modul — ia akan benar di satu app dan
 * menampilkan kunci mentah di app lain. Labelnya karena itu dioper, pola yang
 * sama dengan `AnalyticalTable`.
 *
 * CATATAN YANG BELUM SELESAI
 * ---------------------------------------------------------------------------
 * Preset di bawah memakai tahun **kalender**. D-05 menuntut tahun fiskal dari
 * konfigurasi organisasi, dan bedanya nyata bagi perusahaan yang tahun bukunya
 * tidak mulai Januari. Sampai `E-01` memaparkan tahun fiskal ke frontend, ini
 * benar untuk mayoritas dan salah untuk sebagian — ditulis di sini supaya
 * tidak ditemukan sebagai kejutan.
 */
import { Button } from "../button";
import { cn } from "@ozwals/utils";

/** Rentang yang dipakai pemanggil: dua tanggal kerja, bentuk YYYY-MM-DD. */
export type Period = { from: string; to: string };

export type PeriodPresetId = "thisMonth" | "lastMonth" | "thisQuarter" | "yearToDate";

export const PERIOD_PRESETS: PeriodPresetId[] = [
  "thisMonth",
  "lastMonth",
  "thisQuarter",
  "yearToDate",
];

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Rentang satu preset terhadap `today`.
 *
 * `today` disuntikkan alih-alih dibaca dari `new Date()` di dalam: fungsi
 * tanggal yang membaca jam dinding sendiri hanya bisa diuji pada hari ia
 * ditulis.
 */
export function periodOf(preset: PeriodPresetId, today: Date): Period {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();

  switch (preset) {
    case "thisMonth":
      return { from: iso(new Date(Date.UTC(year, month, 1))), to: iso(today) };
    case "lastMonth": {
      const start = new Date(Date.UTC(year, month - 1, 1));
      // Hari ke-0 bulan ini adalah hari terakhir bulan lalu — tanpa tabel
      // panjang bulan, dan tanpa kasus khusus Februari kabisat.
      const end = new Date(Date.UTC(year, month, 0));
      return { from: iso(start), to: iso(end) };
    }
    case "thisQuarter": {
      const quarterStart = Math.floor(month / 3) * 3;
      return { from: iso(new Date(Date.UTC(year, quarterStart, 1))), to: iso(today) };
    }
    case "yearToDate":
      return { from: iso(new Date(Date.UTC(year, 0, 1))), to: iso(today) };
  }
}

export type PeriodPresetLabels = Record<PeriodPresetId, string> & {
  /** Nama grup tombol, dibacakan pembaca layar. */
  group: string;
  /** Rentang aktif, sudah terformat oleh pemanggil. */
  range: string;
};

/**
 * Deret preset. Satu aktif, dan rentangnya selalu terlihat di sebelahnya.
 *
 * Rentang yang tidak ditampilkan membuat "kuartal ini" menjadi klaim yang tidak
 * bisa diperiksa pembacanya — dan laporan yang angkanya tidak bisa ditelusuri
 * ke rentangnya adalah laporan yang berhenti dipercaya.
 */
export function PeriodPresets({
  active,
  labels,
  onChange,
  className,
}: {
  active: PeriodPresetId;
  labels: PeriodPresetLabels;
  onChange: (preset: PeriodPresetId) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div role="group" aria-label={labels.group} className="flex flex-wrap gap-1">
        {PERIOD_PRESETS.map((preset) => (
          <Button
            key={preset}
            size="sm"
            variant={preset === active ? "default" : "outline"}
            aria-pressed={preset === active}
            onClick={() => onChange(preset)}
          >
            {labels[preset]}
          </Button>
        ))}
      </div>
      <span className="text-xs text-muted-foreground">{labels.range}</span>
    </div>
  );
}
