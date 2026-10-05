/**
 * Menu sidebar. Bentuknya `NavigationGroup` dari `@ozwals/module-sdk`. Label adalah
 * kunci i18n (`app:nav.*`) — sidebar menerjemahkannya sendiri.
 *
 * Modul baru: tambah satu section di sini + satu route di router.tsx.
 */
import type { ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";
import { FileText, Calculator, Blueprint, Receipt, ArrowUUpLeft, ArrowsDownUp, ArrowsLeftRight, Buildings, ClipboardText, Warehouse, Cpu, Factory, Folders, Flask, Gauge, GearSix, ListBullets, Package, Palette, SealCheck, ShieldCheck, SquaresFour, Television, Truck, UserCircle, UsersThree, Wrench, Question, type Icon } from "@phosphor-icons/react";

export const navGroups: NavigationGroup[] = [
  {
    id: "workspace",
    label: "app:nav.workspace",
    sections: [{ id: "home", label: "app:nav.home", path: "/", icon: "SquaresFour" }],
  },
  {
    id: "sales",
    label: "app:nav.salesGroup",
    sections: [
      { id: "quotations", label: "app:nav.quotations", path: "/sales/quotations", icon: "FileText", permission: "sales.quotation.read" },
      { id: "orders", label: "app:nav.orders", path: "/sales/orders", icon: "Receipt", permission: "sales.order.read" },
      { id: "deliveries", label: "app:nav.deliveries", path: "/sales/deliveries", icon: "Truck", permission: "sales.delivery.read" },
      { id: "returns", label: "app:nav.returns", path: "/sales/returns", icon: "ArrowUUpLeft", permission: ["sales.return.read", "warehouse.movement.write"] },
      { id: "price-requests", label: "app:nav.priceRequests", path: "/sales/price-requests", icon: "Calculator", permission: ["sales.quotation.read", "engineering.request.read"] },
    ],
  },
  {
    id: "master",
    label: "app:nav.master",
    sections: [
      { id: "parts", label: "app:nav.parts", path: "/master/parts", icon: "Package", permission: "master.part.read" },
      { id: "services", label: "app:nav.services", path: "/master/services", icon: "Wrench", permission: "master.service.read" },
      { id: "customers", label: "app:nav.customers", path: "/master/customers", icon: "UsersThree", permission: "master.customer.read" },
      { id: "suppliers", label: "app:nav.suppliers", path: "/master/suppliers", icon: "Truck", permission: "master.supplier.read" },
      { id: "machines", label: "app:nav.machines", path: "/master/machines", icon: "Cpu", permission: "master.machine.read" },
      { id: "branches", label: "app:nav.branches", path: "/master/branches", icon: "Buildings", permission: "master.branch.read" },
      { id: "users", label: "app:nav.users", path: "/master/users", icon: "UserCircle", permission: "master.user.read" },
      { id: "roles", label: "app:nav.roles", path: "/master/roles", icon: "ShieldCheck", permission: "master.role.read" },
      { id: "references", label: "app:nav.references", path: "/master/references", icon: "ListBullets", permission: "master.reference.read" },
      // new:module nav
    ],
  },
  {
    id: "warehouse",
    label: "app:nav.warehouseGroup",
    sections: [
      { id: "inventory", label: "app:nav.inventory", path: "/inventory", icon: "Warehouse", permission: "inventory.stock.read" },
      { id: "movements", label: "app:nav.movements", path: "/warehouse/movements", icon: "ArrowsDownUp", permission: "warehouse.movement.read" },
      { id: "transfers", label: "app:nav.transfers", path: "/warehouse/transfers", icon: "ArrowsLeftRight", permission: "warehouse.transfer.read" },
      { id: "opname", label: "app:nav.opname", path: "/warehouse/opname", icon: "ClipboardText", permission: "warehouse.opname.read" },
    ],
  },
  {
    id: "settings",
    label: "app:nav.settingsGroup",
    sections: [{ id: "settings", label: "app:nav.settings", path: "/settings", icon: "GearSix", permission: "settings.config.manage" }],
  },
  {
    id: "engineering",
    label: "app:nav.engineeringGroup",
    sections: [{ id: "estimates", label: "app:nav.estimates", path: "/engineering/estimates", icon: "Blueprint", permission: ["engineering.estimate.read", "engineering.request.read"] }],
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

const icons: Record<string, Icon> = { Blueprint, Receipt, ArrowUUpLeft, FileText, Calculator, ArrowsDownUp, ArrowsLeftRight, Warehouse, Buildings, ClipboardText, Cpu, Factory, Folders, Flask, Gauge, GearSix, ListBullets, Package, Palette, SealCheck, ShieldCheck, SquaresFour, Television, Truck, UserCircle, UsersThree, Wrench };

export function navIcon(name: string | undefined): Icon {
  return (name && icons[name]) || Question;
}

export function renderNavIcon(name: string | undefined, size = 18, options?: { active?: boolean }): ReactNode {
  const Glyph = (name && icons[name]) || Question;
  return <Glyph size={size} weight={options?.active ? "fill" : "regular"} />;
}
