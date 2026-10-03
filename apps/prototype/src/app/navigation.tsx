/**
 * Menu sidebar. Bentuknya `NavigationGroup` dari `@ozwals/module-sdk`. Label adalah
 * kunci i18n (`app:nav.*`) — sidebar menerjemahkannya sendiri.
 *
 * Modul baru: tambah satu section di sini + satu route di router.tsx.
 */
import type { ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";
import { ClipboardText, Factory, Folders, Flask, Gauge, Palette, SealCheck, SquaresFour, Television, UsersThree, Question, type Icon } from "@phosphor-icons/react";

export const navGroups: NavigationGroup[] = [
  {
    id: "workspace",
    label: "app:nav.workspace",
    sections: [{ id: "home", label: "app:nav.home", path: "/", icon: "SquaresFour" }],
  },
  {
    id: "master",
    label: "app:nav.master",
    sections: [
      { id: "customers", label: "app:nav.customers", path: "/customers", icon: "UsersThree", permission: "sales.customer.read" },
      // new:module nav
    ],
  },
  {
    id: "manufacturing",
    label: "app:nav.manufacturing",
    sections: [
      { id: "mfg-wo", label: "app:nav.mfgWo", path: "/manufacturing/work-orders", icon: "Factory", permission: "mfg.workorder.read" },
      { id: "mfg-terminal", label: "app:nav.mfgTerminal", path: "/manufacturing/terminal", icon: "ClipboardText", permission: "mfg.operation.write" },
      { id: "mfg-floor", label: "app:nav.mfgFloor", path: "/manufacturing/shop-floor", icon: "Gauge", permission: "mfg.workorder.read" },
      { id: "mfg-andon", label: "app:nav.mfgAndon", path: "/manufacturing/andon", icon: "Television", permission: "mfg.workorder.read" },
      { id: "mfg-quality", label: "app:nav.mfgQuality", path: "/manufacturing/quality", icon: "SealCheck", permission: "mfg.workorder.read" },
      { id: "mfg-batch", label: "app:nav.mfgBatch", path: "/manufacturing/batches", icon: "Flask", permission: "mfg.workorder.read" },
    ],
  },
  {
    id: "developer",
    label: "app:nav.developer",
    sections: [{ id: "design-system", label: "app:nav.gallery", path: "/design-system", icon: "Palette" }],
  },
];

const icons: Record<string, Icon> = { ClipboardText, Factory, Folders, Flask, Gauge, Palette, SealCheck, SquaresFour, Television, UsersThree };

export function navIcon(name: string | undefined): Icon {
  return (name && icons[name]) || Question;
}

export function renderNavIcon(name: string | undefined, size = 18, options?: { active?: boolean }): ReactNode {
  const Glyph = (name && icons[name]) || Question;
  return <Glyph size={size} weight={options?.active ? "fill" : "regular"} />;
}
