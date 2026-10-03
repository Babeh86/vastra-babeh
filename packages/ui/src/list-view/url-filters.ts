import type { ColumnVisibility, ViewFilters } from "./view-store";

/**
 * Filter sebuah list adalah bagian dari alamatnya, bukan bagian dari sesinya.
 *
 * Ini keputusan K-2: URL menang, dan store hanya menyimpan *nama* view yang
 * diingat. Kalau keduanya sama-sama menyimpan filter aktif, ada dua sumber
 * kebenaran dan yang menang menjadi soal urutan render — bukan bug yang sunyi,
 * tapi render loop.
 *
 * Modul ini hanya menerjemahkan antara `URLSearchParams` dan bentuk filter;
 * ia tidak menyentuh React, sehingga bisa dibaca dan diuji sendiri.
 */

/**
 * Kunci kolom yang tersembunyi, diringkas jadi satu entri.
 *
 * Satu kunci per kolom akan membanjiri query string: sebuah tabel dengan dua
 * puluh kolom menghasilkan dua puluh entri untuk satu klik di panel setelan,
 * dan alamatnya jadi tidak lagi bisa dibaca orang yang menerimanya. Yang
 * ditulis hanya kolom yang *disembunyikan* — kolom yang tampil adalah bawaannya,
 * jadi diam berarti tampil.
 */
export const HIDDEN_COLUMNS_KEY = "cols";

/**
 * Kolom yang bawaannya tersembunyi (`meta.defaultHidden`) tetapi dibuka orang.
 *
 * Pasangan `cols`: yang ditulis tetap hanya penyimpangan dari bawaan kolomnya,
 * jadi alamat tabel yang tidak diubah siapa pun tetap bersih.
 */
export const SHOWN_COLUMNS_KEY = "show";

/** Nilai yang sama dengan bawaan tidak ditulis, supaya alamat layar tetap bersih. */
export function readFilters<S extends ViewFilters>(
  params: URLSearchParams,
  initial: S,
): { filters: S; columns: ColumnVisibility } {
  const filters = { ...initial } as ViewFilters;
  for (const key of Object.keys(initial) as (keyof S & string)[]) {
    const value = params.get(key);
    if (value !== null) filters[key] = value;
  }

  const hidden = params.get(HIDDEN_COLUMNS_KEY);
  const columns: ColumnVisibility = {};
  // `undefined` berarti bawaannya (tampil) — dan kolom yang tidak disebut URL
  // memang harus kembali ke bawaan, bukan ke pilihan render sebelumnya.
  if (hidden) {
    for (const id of hidden.split(",")) {
      if (id) columns[id] = false;
    }
  }
  const shown = params.get(SHOWN_COLUMNS_KEY);
  if (shown) {
    for (const id of shown.split(",")) {
      if (id) columns[id] = true;
    }
  }

  return { filters: filters as S, columns };
}

export function writeFilters<S extends ViewFilters>(
  params: URLSearchParams,
  filters: S,
  columns: ColumnVisibility,
  initial: S,
): URLSearchParams {
  const next = new URLSearchParams(params);

  for (const key of Object.keys(initial) as (keyof S & string)[]) {
    const value = filters[key];
    const isDefault = (value ?? "") === (initial[key] ?? "");
    if (isDefault) next.delete(key);
    else next.set(key, String(value));
  }

  const hidden = Object.keys(columns).filter((id) => columns[id] === false);
  if (hidden.length > 0) next.set(HIDDEN_COLUMNS_KEY, hidden.join(","));
  else next.delete(HIDDEN_COLUMNS_KEY);

  const shown = Object.keys(columns).filter((id) => columns[id] === true);
  if (shown.length > 0) next.set(SHOWN_COLUMNS_KEY, shown.join(","));
  else next.delete(SHOWN_COLUMNS_KEY);

  return next;
}

/** Menggabungkan dua himpunan filter dengan patch yang menang. */
export function mergeFilters<S extends ViewFilters>(base: S, patch: Partial<S>): S {
  return { ...base, ...patch } as S;
}

/**
 * Apakah URL sudah menyatakan sesuatu tentang list ini.
 *
 * Dipakai untuk memutuskan dari mana nilai awal datang. Kunci yang tidak ada di
 * URL jatuh ke bawaan halaman; tapi kalau URL tidak menyebut satu kunci pun,
 * yang berlaku adalah saved view bawaan pengguna — bukan berarti layarnya
 * kosong. Setelah salah satu ditulis, URL yang memutuskan selamanya (K-2).
 */
export function urlHasListState<S extends ViewFilters>(
  params: URLSearchParams,
  initial: S,
): boolean {
  if (params.has(HIDDEN_COLUMNS_KEY) || params.has(SHOWN_COLUMNS_KEY)) return true;
  return (Object.keys(initial) as (keyof S & string)[]).some((key) => params.has(key));
}
