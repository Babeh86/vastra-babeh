import type {
  NavigationGroup,
  NavigationMenuItem,
  NavigationPermission,
  NavigationSection,
} from "@ozwals/module-sdk";

/**
 * Menyaring navigasi menurut izin yang dipegang pengguna.
 *
 * Yang disaring adalah **tawaran**, bukan akses. Rutenya tetap terpasang,
 * URL-nya tetap bisa diketik, dan yang menolaknya tetap backend — dua kali,
 * di middleware dan di repository. Menu yang menyembunyikan
 * sesuatu tidak pernah menjadi alasan sesuatu itu aman.
 *
 * Gunanya lain: sebelum ini seorang pembeli melihat tujuh menu penjualan dan
 * lima menu akuntansi yang seluruhnya berakhir di layar kosong atau 403.
 * Menu yang separuh tujuannya buntu mengajari pembacanya bahwa menu tidak
 * bisa dipercaya — dan sejak itu ia menebak, bukan membaca.
 *
 * Aturannya tiga, dan yang ketiga yang membuatnya berguna:
 *
 *  1. Entri tanpa `permission` selalu terlihat.
 *  2. Larik izin dibaca sebagai **salah satu cukup** — aturan yang sama
 *     dengan `useHasPermission`, supaya menu dan tombol tidak pernah
 *     berbeda pendapat tentang orang yang sama.
 *  3. Simpul yang seluruh anaknya tersaring ikut hilang. Tanpa ini seorang
 *     pembeli tetap melihat judul "Penjualan" yang membuka kekosongan, dan
 *     kekosongan itu terbaca sebagai kerusakan, bukan sebagai batas.
 */

/** Konvensi mode mock — sama seperti `RequirePermission` dan `useHasPermission`. */
const WILDCARD = "*";

function holds(held: readonly string[], permission: NavigationPermission | undefined): boolean {
  if (!permission) return true;
  if (held.includes(WILDCARD)) return true;
  return Array.isArray(permission)
    ? permission.some((code) => held.includes(code))
    : held.includes(permission);
}

function filterItems(
  items: NavigationMenuItem[] | undefined,
  held: readonly string[],
): NavigationMenuItem[] | undefined {
  if (!items) return undefined;

  const kept: NavigationMenuItem[] = [];
  for (const item of items) {
    if (!holds(held, item.permission)) continue;

    const children = filterItems(item.children, held);

    // Simpul yang hanya mengelompokkan — tanpa `path` sendiri — tidak punya
    // arti setelah anaknya habis: mengkliknya tidak menuju ke mana pun.
    if (!item.path && item.children && (children?.length ?? 0) === 0) continue;

    kept.push(children ? { ...item, children } : item);
  }
  return kept;
}

function filterSections(
  sections: NavigationSection[] | undefined,
  held: readonly string[],
): NavigationSection[] {
  const kept: NavigationSection[] = [];
  for (const section of sections ?? []) {
    if (!holds(held, section.permission)) continue;

    const items = filterItems(section.items, held);

    // Section yang mengembang (punya `items`) dan kehilangan seluruh isinya
    // menjadi judul yang membuka kekosongan. Section yang menavigasi langsung
    // (punya `path`) tetap berdiri — ia tidak bergantung pada anak.
    if (section.items && (items?.length ?? 0) === 0) continue;

    kept.push(items ? { ...section, items } : section);
  }
  return kept;
}

export function filterNavGroups(
  groups: readonly NavigationGroup[],
  permissions: readonly string[] | undefined,
): NavigationGroup[] {
  const held = permissions ?? [];

  const kept: NavigationGroup[] = [];
  for (const group of groups) {
    if (!holds(held, group.permission)) continue;

    const sections = filterSections(group.sections, held);
    if (sections.length === 0) continue;

    kept.push({ ...group, sections });
  }
  return kept;
}
