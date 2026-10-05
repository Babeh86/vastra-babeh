/** /master/machines — mesin & workstation, hanya di cabang produksi (Jakarta). */
import { createCollection, type Say } from "@ozwals/mock-server";
import { crudHandlers, decimalField, required, uniqueCode, type FieldErrors } from "./crud";
import { branches, BRANCH_JAKARTA } from "./branches.mock";

export type MachineRow = {
  id: string;
  code: string;
  name: string;
  type: "machine" | "workstation";
  branchId: string;
  hoursPerDay: number;
  workDaysPerMonth: number;
  oeePct: number;
  hourlyRate: string;
  status: "aktif" | "nonaktif";
  createdAt: string;
};

export const machines = createCollection<MachineRow>(
  "master-machines",
  () => {
    const rows: [string, string, MachineRow["type"], number, number][] = [
      ["LSR-01", "Laser Cutting 3kW", "machine", 79, 300_000], ["PBR-01", "Press Brake 100T", "machine", 82, 180_000],
      ["SHR-01", "Shearing 6 mm", "machine", 85, 120_000], ["BND-01", "Mesin Bending Pipa", "machine", 80, 95_000],
      ["WLD-01", "Welding Station 1", "workstation", 88, 75_000], ["WLD-02", "Welding Station 2", "workstation", 88, 75_000],
      ["LTH-01", "Bubut Konvensional", "machine", 76, 110_000], ["PWC-01", "Line Powder Coating", "machine", 84, 220_000],
      ["ASY-01", "Meja Assembly 1", "workstation", 90, 45_000], ["ASY-02", "Meja Assembly 2", "workstation", 90, 45_000],
      ["PCK-01", "Area Packing", "workstation", 92, 30_000],
    ];
    return rows.map(([code, name, type, oeePct, rate], i) => ({
      id: `mc-${i + 1}`, code, name, type, branchId: BRANCH_JAKARTA, hoursPerDay: 7, workDaysPerMonth: 22, oeePct, hourlyRate: String(rate),
      status: "aktif" as const, createdAt: "2026-01-01T00:00:00.000Z",
    }));
  },
  { searchFields: ["code", "name"], idPrefix: "mc" },
);

function validate(s: Say, body: Partial<MachineRow>, selfId?: string): FieldErrors {
  const errors = uniqueCode(machines, s, body.code, selfId);
  required(s, errors, "name", body.name);
  const branch = branches.find(body.branchId ?? "");
  if (!branch) errors.branchId = [s("Cabang wajib dipilih.", "Branch is required.")];
  else if (!branch.isProduction) errors.branchId = [s("Mesin hanya bisa didaftarkan di cabang produksi.", "Machines can only be registered at a production branch.")];
  if (!body.hoursPerDay || body.hoursPerDay <= 0 || body.hoursPerDay > 24) errors.hoursPerDay = [s("Jam kerja 1–24.", "Hours per day must be 1–24.")];
  if (!body.workDaysPerMonth || body.workDaysPerMonth <= 0 || body.workDaysPerMonth > 31) errors.workDaysPerMonth = [s("Hari kerja 1–31.", "Work days must be 1–31.")];
  if (body.oeePct === undefined || body.oeePct < 0 || body.oeePct > 100) errors.oeePct = [s("OEE 0–100%.", "OEE must be 0–100%.")];
  return decimalField(s, errors, "hourlyRate", body.hourlyRate);
}

export function machineHandlers(base: string) {
  return crudHandlers<MachineRow>({
    url: `${base}/master/machines`,
    collection: machines,
    permission: { read: "master.machine.read", write: "master.machine.write" },
    notFoundMessage: ["Mesin tidak ditemukan.", "Machine not found."],
    validate: (s, body, selfId) => validate(s, body, selfId),
  });
}
