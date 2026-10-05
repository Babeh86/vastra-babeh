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
      ["PCS", "Pieces"], ["SET", "Set"], ["KG", "Kilogram"], ["M", "Meter"], ["LBR", "Lembar"], ["BTG", "Batang"],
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

const kinds = { uom: uoms, categories, materials } as const;

export function referenceHandlers(base: string) {
  return (Object.keys(kinds) as (keyof typeof kinds)[]).flatMap((kind) =>
    crudHandlers<ReferenceRow>({
      url: `${base}/master/references/${kind}`,
      collection: kinds[kind],
      permission: { read: "master.reference.read", write: "master.reference.write" },
      notFoundMessage: ["Data referensi tidak ditemukan.", "Reference not found."],
      validate: (s: Say, body, selfId) => required(s, uniqueCode(kinds[kind], s, body.code, selfId), "name", body.name),
    }),
  );
}
