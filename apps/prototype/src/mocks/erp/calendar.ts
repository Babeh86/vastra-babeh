/**
 * Kalender kerja pabrik — nilai default & validasi untuk backend palsu.
 * Rumusnya sendiri tinggal di `features/settings/calendar.ts` supaya UI tidak mengimpor mock.
 */
import type { WorkCalendar } from "@/features/settings/settings.api";
import type { Say } from "@ozwals/mock-server";

export { defaultCalendar, effectiveHoursPerDay, workDaysInMonth, capacityHoursFor, isWorkingDay, nextWorkingDay, DAY_NAMES } from "@/features/settings/calendar";
export function validateCalendar(body: WorkCalendar, s: Say): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (!Number.isFinite(body.shiftsPerDay) || body.shiftsPerDay < 1 || body.shiftsPerDay > 3)
    errors.shiftsPerDay = [s("Shift per hari 1–3.", "Shifts per day must be 1–3.")];
  if (!Number.isFinite(body.shiftHours) || body.shiftHours < 1 || body.shiftHours > 24)
    errors.shiftHours = [s("Jam per shift 1–24.", "Hours per shift must be 1–24.")];
  if (!Number.isFinite(body.breakMinutesPerShift) || body.breakMinutesPerShift < 0 || body.breakMinutesPerShift > 240)
    errors.breakMinutesPerShift = [s("Istirahat 0–240 menit.", "Break must be 0–240 minutes.")];
  if (!body.workDays?.length) errors.workDays = [s("Pilih minimal satu hari kerja.", "Choose at least one working day.")];
  const seen = new Set<string>();
  (body.holidays ?? []).forEach((h, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date ?? "")) errors[`holidays.${i}.date`] = [s("Tanggal tidak valid.", "Invalid date.")];
    else if (seen.has(h.date)) errors[`holidays.${i}.date`] = [s("Tanggal ganda.", "Duplicate date.")];
    seen.add(h.date);
    if (!h.name?.trim()) errors[`holidays.${i}.name`] = [s("Nama hari libur wajib.", "Holiday name is required.")];
  });
  const seenExtra = new Set<string>();
  (body.extraWorkDays ?? []).forEach((h, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date ?? "")) errors[`extraWorkDays.${i}.date`] = [s("Tanggal tidak valid.", "Invalid date.")];
    else if (seenExtra.has(h.date)) errors[`extraWorkDays.${i}.date`] = [s("Tanggal ganda.", "Duplicate date.")];
    else if (seen.has(h.date)) errors[`extraWorkDays.${i}.date`] = [s("Tanggal ini sudah menjadi hari libur.", "This date is already a holiday.")];
    seenExtra.add(h.date);
    if (!h.name?.trim()) errors[`extraWorkDays.${i}.name`] = [s("Keterangan hari masuk wajib.", "A reason for the extra day is required.")];
  });
  for (const [id, hours] of Object.entries(body.machineMaintenance ?? {})) {
    if (!Number.isFinite(hours) || hours < 0 || hours > 744)
      errors[`machineMaintenance.${id}`] = [s("Jam maintenance 0–744.", "Maintenance hours must be 0–744.")];
  }
  return errors;
}
