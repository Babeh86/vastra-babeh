/**
 * Kalender kerja pabrik — fungsi murni, dipakai UI (pratinjau & kalender Settings) dan mock
 * (kapasitas mesin).
 *
 * Mesin berjalan `shift × jam` per hari, dikurangi istirahat tiap shift, lalu dikurangi maintenance
 * bulanan mesin. Hari kerja dan libur nasional menentukan berapa hari mesin benar-benar tersedia.
 * Selain libur, PPIC bisa menambah **hari masuk** (mis. Sabtu produksi tambahan).
 *
 *   hariKerja(bulan) = hari sesuai `workDays` − libur + hari masuk
 *   jamEfektif/hari  = shift × jam − (shift × istirahat ÷ 60)
 *   kapasitas/bulan  = hariKerja × jamEfektif × OEE − maintenance
 */
import type { WorkCalendar } from "./settings.api";

export const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function defaultCalendar(): WorkCalendar {
  return {
    shiftsPerDay: 3,
    shiftHours: 8,
    breakMinutesPerShift: 60,
    // Senin–Sabtu; Minggu libur.
    workDays: [1, 2, 3, 4, 5, 6],
    holidays: [
      { date: "2026-01-01", name: "Tahun Baru" },
      { date: "2026-08-17", name: "Hari Kemerdekaan" },
      { date: "2026-12-25", name: "Hari Natal" },
    ],
    extraWorkDays: [],
    machineMaintenance: {},
  };
}

/** Jam kerja efektif per hari (sudah dikurangi istirahat tiap shift). */
export function effectiveHoursPerDay(cal: WorkCalendar): number {
  const shifts = Math.max(1, Number(cal.shiftsPerDay) || 1);
  const hours = Math.max(1, Number(cal.shiftHours) || 1);
  const breaks = Math.max(0, Number(cal.breakMinutesPerShift) || 0);
  return Math.max(0, shifts * hours - (shifts * breaks) / 60);
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Hari kerja dalam satu bulan (`YYYY-MM`): cocok `workDays`, bukan libur, ditambah hari masuk. */
export function workDaysInMonth(cal: WorkCalendar, month: string): number {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return 0;
  const holidays = new Set((cal.holidays ?? []).map((h) => h.date));
  const extra = new Set((cal.extraWorkDays ?? []).map((h) => h.date));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= days; day += 1) {
    const d = new Date(Date.UTC(y, m - 1, day));
    const key = iso(d);
    if (holidays.has(key)) continue;
    if (extra.has(key)) {
      count += 1;
      continue;
    }
    if (cal.workDays.includes(d.getUTCDay())) count += 1;
  }
  return count;
}

/** Kapasitas satu mesin pada satu bulan (`YYYY-MM`), dalam jam. */
export function capacityHoursFor(machine: { id: string; oeePct: number }, cal: WorkCalendar, month: string): number {
  const days = workDaysInMonth(cal, month);
  const oee = Math.max(0, Math.min(100, Number(machine.oeePct) || 0)) / 100;
  const maintenance = Math.max(0, Number(cal.machineMaintenance?.[machine.id]) || 0);
  return Math.max(0, days * effectiveHoursPerDay(cal) * oee - maintenance);
}

/** Apakah tanggal (`YYYY-MM-DD`) termasuk hari kerja. */
export function isWorkingDay(cal: WorkCalendar, date: string): boolean {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return false;
  if ((cal.holidays ?? []).some((h) => h.date === date)) return false;
  if ((cal.extraWorkDays ?? []).some((h) => h.date === date)) return true;
  return cal.workDays.includes(d.getDay());
}

/** Jenis satu tanggal pada kalender: hari kerja biasa, hari masuk tambahan, libur, atau akhir pekan. */
export type DayKind = "workday" | "extra" | "holiday" | "off";

export function dayKind(cal: WorkCalendar, date: string): DayKind {
  if ((cal.holidays ?? []).some((h) => h.date === date)) return "holiday";
  if ((cal.extraWorkDays ?? []).some((h) => h.date === date)) return "extra";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "off";
  return cal.workDays.includes(d.getDay()) ? "workday" : "off";
}

/** Tanggal kerja berikutnya (termasuk hari ini bila hari kerja). */
export function nextWorkingDay(cal: WorkCalendar, date: string): string {
  const d = new Date(`${date}T00:00:00`);
  for (let i = 0; i < 60; i += 1) {
    const key = iso(new Date(d.getTime() + i * 86_400_000));
    if (isWorkingDay(cal, key)) return key;
  }
  return date;
}

/** Daftar tanggal satu bulan (`YYYY-MM`), 6 baris × 7 kolom, mulai Senin. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return [];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  // Senin = kolom 0 → geser: Minggu (0) jadi 6.
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= total; day += 1) cells.push(iso(new Date(Date.UTC(y, m - 1, day))));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Tambah bulan ke `YYYY-MM` (delta boleh negatif). */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Ubah `YYYY-MM-DD` → `{ year, month, day }` untuk input terpisah. */
export function parseDateParts(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year: year || 0, month: month || 0, day: day || 0 };
}

/** Susun `YYYY-MM-DD` dari bagian; kosong bila tidak lengkap. */
export function toDateString(year: number, month: number, day: number): string {
  if (!year || !month || !day) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

