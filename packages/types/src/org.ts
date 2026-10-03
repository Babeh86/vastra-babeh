/**
 * Bentuk scope organisasi — kontrak lintas repo, bukan detail implementasi.
 *
 * `kind` memakai kosakata yang sama persis dengan backend (`all`, `unit`,
 * `unit_children`, `own`), yang di backend ditegakkan di dua lapis: middleware
 * chi memeriksa objek+aksi, repository menerapkan scope baris bersama filter
 * `tenant_id`. Karena itu tipenya tinggal di sini, sejajar dengan `Decimal`
 * dan envelope, bukan di paket data mock — paket mock harus
 * bisa dicabut seluruhnya ketika endpoint nyata siap tanpa menyeret tipe
 * kontrak ikut hilang.
 */
// `org_unit_id` nullable mengikuti `auth.MeResponse` di backend.
export type OrgScope = {
  kind: "all" | "unit_children" | "unit" | "own";
  org_unit_id?: string | null;
};

export type OrgLevel = "client" | "company" | "site" | "location" | "channel";

/**
 * Unit wildcard: satu set baris untuk seluruh instalasi.
 *
 * Konfigurasi tingkat klien membawa `*` dan mengabaikan scope picker. Tidak ada
 * dokumen yang pernah di-scope ke sini — sebuah dokumen selalu milik suatu unit.
 */
export const CLIENT_SCOPE = "*";
