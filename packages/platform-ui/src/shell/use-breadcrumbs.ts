import { useLocation } from "react-router-dom";
import type { NavigationGroup } from "@ozwals/module-sdk";
import { useShellUi } from "./use-shell-ui";

export type Crumb = { label: string; href?: string };

/**
 * `pathname` names `path` itself, or something nested under it. `/` is
 * never a prefix match for anything else — every path starts with `/`, so
 * treating the root as a normal prefix would make Dashboard's `/` section
 * claim every other shell page (`/settings` included).
 */
function matchesPath(pathname: string, path: string): boolean {
  if (path === "/" || path === "/dashboard") return pathname === "/" || pathname === "/dashboard";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Jejaknya mengikuti sidebar: `Section › Item`.
 * Modul **adalah** sectionnya, jadi namanya tidak diulang di depan
 * ("Penjualan › Penjualan › Pesanan Penjualan").
 *
 * Yang dipilih selalu kecocokan **terpanjang**, bukan yang pertama ditemukan:
 * `/inventory/stock` dan `/inventory` sama-sama cocok sebagai awalan, dan yang
 * benar adalah yang lebih spesifik.
 */
function crumbsForPath(groups: NavigationGroup[], pathname: string): Crumb[] {
  type Candidate = { crumbs: Crumb[]; path: string };
  const candidates: Candidate[] = [];

  for (const group of groups) {
    for (const section of group.sections) {
      if (section.path && matchesPath(pathname, section.path)) {
        candidates.push({
          crumbs: [{ label: section.label, href: section.path }],
          path: section.path,
        });
      }
      for (const item of section.items ?? []) {
        if (!item.path || !matchesPath(pathname, item.path)) continue;
        candidates.push({
          crumbs: [{ label: section.label }, { label: item.label, href: item.path }],
          path: item.path,
        });
      }
    }
  }

  if (candidates.length === 0) return [];

  const best = candidates.reduce((a, b) => (b.path.length > a.path.length ? b : a));
  return trim(best.crumbs);
}

const trim = (crumbs: Crumb[]) => (crumbs.length > 1 ? crumbs : []);

/**
 * Derives the active page's breadcrumb trail from the navigation groups:
 *
 *   `Section › Item`
 *
 * Single-crumb trails (the dashboard itself, an unscoped settings screen)
 * return empty so the caller can omit the trail entirely rather than
 * repeating the page header above itself.
 */
export function useBreadcrumbs(): Crumb[] {
  const { pathname } = useLocation();
  const { groups } = useShellUi();
  return crumbsForPath(groups, pathname);
}
