import type { NavigationMenuItem, NavigationSection } from "@ozwals/module-sdk";

export function routeIsActive(path: string | undefined, pathname: string): boolean {
  if (!path) return false;
  if (path === "/" || path === "/dashboard") {
    return pathname === "/" || pathname === "/dashboard";
  }
  return path === pathname || pathname.startsWith(`${path}/`);
}

export function menuItemHasActiveRoute(item: NavigationMenuItem, pathname: string): boolean {
  if (routeIsActive(item.path, pathname)) return true;
  return item.children?.some((child) => menuItemHasActiveRoute(child, pathname)) ?? false;
}

export function sectionHasActiveRoute(section: NavigationSection, pathname: string): boolean {
  if (routeIsActive(section.path, pathname)) return true;
  return section.items?.some((item) => menuItemHasActiveRoute(item, pathname)) ?? false;
}

export function firstMenuItemPath(items: NavigationMenuItem[]): string | undefined {
  for (const item of items) {
    if (item.path) return item.path;
    const nested = item.children ? firstMenuItemPath(item.children) : undefined;
    if (nested) return nested;
  }
  return undefined;
}

export function collectActiveMenuKeys(
  items: NavigationMenuItem[],
  pathname: string,
  prefix: string,
): Set<string> {
  const keys = new Set<string>();

  function visit(item: NavigationMenuItem, key: string): boolean {
    const childActive = item.children?.some((child) => visit(child, `${key}/${child.id}`)) ?? false;
    const active = routeIsActive(item.path, pathname) || childActive;
    if (active && item.children?.length) keys.add(key);
    return active;
  }

  for (const item of items) visit(item, `${prefix}/${item.id}`);
  return keys;
}

export interface MenuItemGroup {
  /** The group's heading (an i18n key), or null for items that carry none. */
  label: string | null;
  items: NavigationMenuItem[];
}

/**
 * Splits a section's items into headed groups by `NavigationMenuItem.group`,
 * in order of each group's first appearance. A section whose items carry no
 * `group` comes back as one headless group — the flat list it always was.
 */
export function groupMenuItems(items: NavigationMenuItem[]): MenuItemGroup[] {
  const groups: MenuItemGroup[] = [];
  for (const item of items) {
    const label = item.group ?? null;
    const existing = groups.find((group) => group.label === label);
    if (existing) existing.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
