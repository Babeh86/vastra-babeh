/** /master/references/{uom|categories|materials} — tabel kecil code + name. */
import { createCollection, type Say } from "@ozwals/mock-server";
import { crudHandlers, required, uniqueCode } from "./crud";

export type ReferenceRow = { id: string; code: string; name: string; status: "aktif" | "nonaktif"; createdAt: string };

const mk = (prefix: string, items: [string, string][]): ReferenceRow[] =>
  items.map(([code, name], i) => ({ id: `${prefix}-${i + 1}`, code, name, status: "aktif", createdAt: "2026-01-01T00:00:00.000Z" }));

export const uoms = createCollection<ReferenceRow>(
  "master-uom",
  () =>
    mk("uom", [
      ["PCS", "Pieces"], ["SET", "Set"], ["KG", "Kilogram"], ["M", "Meter"], ["M2", "Meter persegi"], ["LBR", "Lembar"], ["BTG", "Batang"],
      ["ROL", "Roll"], ["LTR", "Liter"], ["JAM", "Jam"], ["PAKET", "Paket"],
    ]),
  { searchFields: ["code", "name"], idPrefix: "uom" },
);

export const categories = createCollection<ReferenceRow>(
  "master-categories",
  () =>
    mk("cat", [
      ["BEARING", "Bearing & Bushing"], ["ROLLER", "Roller & Idler"], ["BELT", "Belt & Sabuk"], ["MOTOR", "Motor & Gearbox"],
      ["PLAT", "Plat & Profil"], ["FASTENER", "Baut & Mur"], ["ELECTRIC", "Komponen Listrik"], ["CONSUMABLE", "Consumable"], ["FG", "Produk Jadi & Sub-assy"],
    ]),
  { searchFields: ["code", "name"], idPrefix: "cat" },
);

export const materials = createCollection<ReferenceRow>(
  "master-materials",
  () =>
    mk("mat", [
      ["SS400", "Baja karbon SS400"], ["SUS304", "Stainless SUS304"], ["AL6061", "Aluminium 6061"], ["PU", "Polyurethane"],
      ["RUBBER", "Karet"], ["NYLON", "Nylon / PA6"], ["CU", "Tembaga"], ["NA", "Tidak berlaku"],
    ]),
  { searchFields: ["code", "name"], idPrefix: "mat" },
);

/** Jabatan operator + tarif dasar per jam (PRD §4.1, dipakai Engineering & Production 008). */
export type PositionRate = { machineId: string; hourlyRate: string };
export type PositionRow = { id: string; code: string; name: string; hourlyRate: string; workstationRates?: PositionRate[]; status: "aktif" | "nonaktif"; createdAt: string };

/** Tarif khusus per workstation (id mesin dari master mesin) untuk beberapa jabatan seed. */
const POSITION_WORKSTATION_RATES: Record<string, PositionRate[]> = {
  "OP-LAS": [{ machineId: "mc-5", hourlyRate: "95000" }, { machineId: "mc-6", hourlyRate: "92000" }],
  "OP-COATING": [{ machineId: "mc-8", hourlyRate: "85000" }],
  "OP-LASER": [{ machineId: "mc-1", hourlyRate: "105000" }],
};

export const positions = createCollection<PositionRow>(
  "master-positions",
  () =>
    (
      [
        ["OP-LAS", "Operator Las", 75_000], ["OP-MESIN", "Operator Mesin", 85_000], ["OP-BUBUT", "Operator Bubut", 90_000],
        ["OP-BENDING", "Operator Bending", 82_000], ["OP-LASER", "Operator Laser Cutting", 95_000], ["OP-COATING", "Operator Powder Coating", 78_000],
        ["HELPER", "Helper", 45_000], ["FINISHING", "Operator Finishing", 60_000], ["QC", "Inspector QC", 88_000],
        ["SUP-PROD", "Supervisor Produksi", 130_000], ["PPC", "Staf PPIC", 105_000], ["DRIVER", "Driver Gudang", 55_000],
      ] as [string, string, number][]
    ).map(([code, name, rate], i) => ({ id: `pos-${i + 1}`, code, name, hourlyRate: String(rate), workstationRates: POSITION_WORKSTATION_RATES[code] ?? [], status: "aktif" as const, createdAt: "2026-01-01T00:00:00.000Z" })),
  { searchFields: ["code", "name"], idPrefix: "pos" },
);

/** Validasi jabatan: kode unik, nama wajib, tarif & override tarif desimal, tanpa workstation ganda. */
function validatePosition(s: Say, body: Partial<PositionRow>, selfId?: string) {
  const errors = required(s, uniqueCode(positions, s, body.code, selfId), "name", body.name);
  const dec = (field: string, value: unknown) => {
    if (value !== undefined && value !== "" && !/^\d+(\.\d+)?$/.test(String(value))) errors[field] = [s("Harus angka desimal.", "Must be a decimal.")];
  };
  dec("hourlyRate", body.hourlyRate);
  const seen = new Set<string>();
  (body.workstationRates ?? []).forEach((r, i) => {
    if (!r.machineId) errors[`workstationRates.${i}.machineId`] = [s("Workstation wajib dipilih.", "Workstation is required.")];
    else if (seen.has(r.machineId)) errors[`workstationRates.${i}.machineId`] = [s("Workstation ganda.", "Duplicate workstation.")];
    seen.add(r.machineId);
    dec(`workstationRates.${i}.hourlyRate`, r.hourlyRate);
  });
  return errors;
}

const kinds = { uom: uoms, categories, materials } as const;

export function referenceHandlers(base: string) {
  const refHandlers = (Object.keys(kinds) as (keyof typeof kinds)[]).flatMap((kind) =>
    crudHandlers<ReferenceRow>({
      url: `${base}/master/references/${kind}`,
      collection: kinds[kind],
      permission: { read: "master.reference.read", write: "master.reference.write" },
      notFoundMessage: ["Data referensi tidak ditemukan.", "Reference not found."],
      validate: (s: Say, body, selfId) => required(s, uniqueCode(kinds[kind], s, body.code, selfId), "name", body.name),
    }),
  );
  const positionHandlers = crudHandlers<PositionRow>({
    url: `${base}/master/positions`,
    collection: positions,
    permission: { read: "master.reference.read", write: "master.reference.write" },
    notFoundMessage: ["Jabatan tidak ditemukan.", "Position not found."],
    validate: (s, body, selfId) => validatePosition(s, body, selfId),
    normalize: (body) => ({ ...body, workstationRates: body.workstationRates ?? [] }),
  });
  return [...refHandlers, ...positionHandlers];
}
