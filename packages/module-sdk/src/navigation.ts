import type { ModuleId } from "./module";
import type { PermissionCode } from "./permission";

export interface NavigationItem {
  moduleId: ModuleId;
  label: string;
  path: string;
  icon?: string;
}

/**
 * Izin yang harus dipegang supaya entri navigasi ini terlihat.
 *
 * Tidak diisi berarti selalu terlihat — dan itu keputusan, bukan kelalaian:
 * Dasbor, Setelan, dan katalog fitur memang dituju setiap orang, dan menu
 * yang menyembunyikan jalan pulang tidak menolong siapa pun.
 *
 * Sebuah larik dibaca sebagai **salah satu cukup**, mengikuti aturan yang
 * sudah dipakai `useHasPermission`. Menyembunyikan menu bukan kendali
 *: rutenya tetap bisa diketik, dan yang menolaknya tetap server.
 * Yang dikerjakan penyaring ini adalah menghapus tujuan yang pasti berakhir
 * di layar 403 — daftar menu yang separuhnya buntu mengajari pembacanya
 * bahwa menu tidak bisa dipercaya.
 */
export type NavigationPermission = PermissionCode | PermissionCode[];

/**
 * Third level of the sidebar tree: a leaf (or nested) menu entry inside a
 * `NavigationSection`. `path` is omitted for a purely-grouping node whose
 * `children` carry the real destinations.
 */
export interface NavigationMenuItem {
  id: string;
  label: string;
  path?: string;
  /** Icon name, resolved by whatever icon set the consuming app renders. */
  icon?: string;
  badge?: string;
  permission?: NavigationPermission;
  /**
   * Judul seksi (kunci i18n) tempat item ini dikelompokkan di sidebar dan
   * flyout-nya. Item bertetangga dengan `group` yang sama tampil di bawah satu
   * judul; urutan seksi mengikuti kemunculan pertamanya. Dipakai modul yang
   * layarnya terlalu banyak untuk satu daftar datar (Inventory: 22 layar).
   * Tidak diisi di seluruh section berarti daftar datar tanpa judul.
   */
  group?: string;
  children?: NavigationMenuItem[];
}

/**
 * Second level: one entry in the sidebar's top-level list. A section with no
 * `items` and a `path` navigates directly; a section with `items` expands
 * into a menu tree.
 */
export interface NavigationSection {
  id: string;
  label: string;
  /**
   * Label pendek (kunci i18n) untuk rail ringkas 80px, tempat label penuh
   * tidak muat di bawah ikon — "Purchasing" menjadi "Purchase". Tidak diisi
   * berarti `label` dipakai apa adanya.
   */
  shortLabel?: string;
  path?: string;
  icon?: string;
  permission?: NavigationPermission;
  items?: NavigationMenuItem[];
}

/**
 * Top level: a labeled group of sections, optionally scoped to one module.
 * A group with a single section renders without its own heading — see the
 * consuming sidebar's grouping rule.
 */
export interface NavigationGroup {
  id: string;
  label: string;
  moduleId?: ModuleId;
  permission?: NavigationPermission;
  /**
   * Menu developer — katalog layar yang berjalan, bukan tempat bekerja.
   * Sidebar menaruhnya paling bawah dengan penanda "Dev"; host yang
   * memutuskan apakah grup ini ikut dikirim sama sekali (lihat `MainLayout`).
   */
  developer?: boolean;
  sections: NavigationSection[];
}
