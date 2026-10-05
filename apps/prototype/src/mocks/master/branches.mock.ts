/** /master/branches — 3 cabang; produksi hanya Jakarta. Lokasi (rak/area) nested. */
import { createCollection, newId, type Say } from "@ozwals/mock-server";
import { crudHandlers, required, uniqueCode, type FieldErrors } from "./crud";

export type LocationRow = { id: string; code: string; name: string };
export type BranchRow = {
  id: string;
  code: string;
  name: string;
  address?: string;
  isProduction: boolean;
  locations: LocationRow[];
  status: "aktif" | "nonaktif";
  createdAt: string;
};

export const BRANCH_JAKARTA = "br-jkt";
export const BRANCH_SURABAYA = "br-sby";
export const BRANCH_MEDAN = "br-mdn";

const loc = (prefix: string, names: string[]): LocationRow[] =>
  names.map((name, i) => ({ id: `${prefix}-loc-${i + 1}`, code: `${prefix.toUpperCase().replace("BR-", "")}-${String(i + 1).padStart(2, "0")}`, name }));

export const branches = createCollection<BranchRow>(
  "master-branches",
  () => [
    {
      id: BRANCH_JAKARTA, code: "JKT", name: "Jakarta (Pusat & Pabrik)", address: "Jl. Raya Bekasi KM 21, Cakung, Jakarta Timur",
      isProduction: true, status: "aktif", createdAt: "2026-01-01T00:00:00.000Z",
      locations: loc(BRANCH_JAKARTA, ["Rak A — Bearing", "Rak B — Roller", "Rak C — Belt", "Area Plat", "Gudang FG", "Area Reject"]),
    },
    {
      id: BRANCH_SURABAYA, code: "SBY", name: "Surabaya", address: "Jl. Margomulyo No. 44, Surabaya",
      isProduction: false, status: "aktif", createdAt: "2026-01-01T00:00:00.000Z",
      locations: loc(BRANCH_SURABAYA, ["Rak 1", "Rak 2", "Area Reject"]),
    },
    {
      id: BRANCH_MEDAN, code: "MDN", name: "Medan", address: "Jl. Gatot Subroto KM 7, Medan",
      isProduction: false, status: "aktif", createdAt: "2026-01-01T00:00:00.000Z",
      locations: loc(BRANCH_MEDAN, ["Rak 1", "Rak 2", "Area Reject"]),
    },
  ],
  { searchFields: ["code", "name"], idPrefix: "br" },
);

function validate(s: Say, body: Partial<BranchRow>, selfId?: string): FieldErrors {
  const errors = required(s, uniqueCode(branches, s, body.code, selfId), "name", body.name);
  const codes = new Set<string>();
  (body.locations ?? []).forEach((l, i) => {
    if (!l.code?.trim() || !l.name?.trim()) errors[`locations.${i}.code`] = [s("Kode & nama lokasi wajib diisi.", "Location code & name are required.")];
    else if (codes.has(l.code)) errors[`locations.${i}.code`] = [s("Kode lokasi ganda.", "Duplicate location code.")];
    codes.add(l.code);
  });
  return errors;
}

export function branchHandlers(base: string) {
  return crudHandlers<BranchRow>({
    url: `${base}/master/branches`,
    collection: branches,
    permission: { read: "master.branch.read", write: "master.branch.write" },
    notFoundMessage: ["Cabang tidak ditemukan.", "Branch not found."],
    validate: (s, body, selfId) => validate(s, body, selfId),
    normalize: (body) => ({ ...body, locations: (body.locations ?? []).map((l) => ({ ...l, id: l.id || newId("loc") })) }),
    blockDelete: (row, s) =>
      row.id === BRANCH_JAKARTA
        ? { code: "branch_in_use", message: s("Cabang produksi tidak bisa dihapus.", "The production branch cannot be deleted.") }
        : null,
  });
}
