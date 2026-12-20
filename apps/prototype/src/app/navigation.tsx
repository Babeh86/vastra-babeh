/**
 * Menu sidebar. Bentuknya `NavigationGroup` dari `@ozwals/module-sdk`. Label adalah
 * kunci i18n (`app:nav.*`) — sidebar menerjemahkannya sendiri.
 *
 * Modul baru: tambah satu section di sini + satu route di router.tsx.
 */
import type { ReactNode } from "react";
import type { NavigationGroup } from "@ozwals/module-sdk";
import {
  FileText,
  Calculator,
  Blueprint,
  Receipt,
  ArrowUUpLeft,
  ArrowsDownUp,
  ArrowsLeftRight,
  Buildings,
  ClipboardText,
  Warehouse,
  Cpu,
  Factory,
  Folders,
  Gauge,
  GearSix,
  ListBullets,
  Package,
  Palette,
  ShieldCheck,
  SquaresFour,
  Television,
  Truck,
  UserCircle,
  UsersThree,
  Wrench,
  Question,
  ChartLine,
  ListChecks,
  ShoppingCart,
  ClockCounterClockwise,
  type Icon,
} from "@phosphor-icons/react";

export const navGroups: NavigationGroup[] = [
  {
    id: "workspace",
    label: "app:nav.workspace",
    sections: [
      { id: "dashboard", label: "app:nav.home", path: "/", icon: "SquaresFour" },
      { id: "launchpad", label: "app:nav.launchpad", path: "/home", icon: "SquaresFour" },
      {
        id: "notifications",
        label: "app:nav.notifications",
        path: "/dashboard/notifications",
        icon: "ClipboardText",
      },
      {
        id: "audit",
        label: "app:nav.audit",
        path: "/dashboard/audit",
        icon: "ClockCounterClockwise",
      },
    ],
  },
  {
    id: "sales",
    label: "app:nav.salesGroup",
    sections: [
      {
        id: "quotations",
        label: "app:nav.quotations",
        path: "/sales/quotations",
        icon: "FileText",
        permission: "sales.quotation.read",
      },
      {
        id: "orders",
        label: "app:nav.orders",
        path: "/sales/orders",
        icon: "Receipt",
        permission: "sales.order.read",
      },
      {
        id: "deliveries",
        label: "app:nav.deliveries",
        path: "/sales/deliveries",
        icon: "Truck",
        permission: "sales.delivery.read",
      },
      {
        id: "returns",
        label: "app:nav.returns",
        path: "/sales/returns",
        icon: "ArrowUUpLeft",
        permission: ["sales.return.read", "warehouse.movement.write"],
      },
      {
        id: "price-requests",
        label: "app:nav.priceRequests",
        path: "/sales/price-requests",
        icon: "Calculator",
        permission: ["sales.quotation.read", "engineering.request.read"],
      },
    ],
  },
  {
    id: "engineering",
    label: "app:nav.engineeringGroup",
    sections: [
      {
        id: "estimates",
        label: "app:nav.estimates",
        path: "/engineering/estimates",
        icon: "Blueprint",
        permission: ["engineering.estimate.read", "engineering.request.read"],
      },
    ],
  },
  {
    id: "ppic",
    label: "app:nav.ppicGroup",
    sections: [
      {
        id: "ppic-requests",
        label: "app:nav.ppicRequests",
        path: "/ppic/order-requests",
        icon: "ListChecks",
        permission: "ppic.order.read",
      },
      {
        id: "ppic-work-orders",
        label: "app:nav.ppicWorkOrders",
        path: "/ppic/work-orders",
        icon: "Factory",
        permission: "ppic.workorder.read",
      },
      {
        id: "ppic-schedule",
        label: "app:nav.ppicSchedule",
        path: "/ppic/schedule",
        icon: "Gauge",
        permission: "ppic.schedule.read",
      },
      {
        id: "ppic-bons",
        label: "app:nav.ppicBons",
        path: "/ppic/bons",
        icon: "Package",
        permission: "ppic.control.read",
      },
      {
        id: "ppic-needs",
        label: "app:nav.ppicNeeds",
        path: "/ppic/purchase-needs",
        icon: "ShoppingCart",
        permission: "ppic.mrp.read",
      },
      {
        id: "ppic-goods",
        label: "app:nav.ppicGoods",
        path: "/ppic/inventory",
        icon: "Boxes",
        permission: "ppic.control.read",
      },
    ],
  },
  {
    id: "production",
    label: "app:nav.productionGroup",
    sections: [
      {
        id: "production-wo",
        label: "app:nav.productionWo",
        path: "/production/work-orders",
        icon: "Factory",
        permission: "production.progress.read",
      },
      {
        id: "production-machines",
        label: "app:nav.productionMachines",
        path: "/production/machines",
        icon: "Gauge",
        permission: "production.progress.read",
      },
      {
        id: "production-andon",
        label: "app:nav.productionAndon",
        path: "/production/andon",
        icon: "Television",
      },
    ],
  },
  {
    id: "purchase",
    label: "app:nav.purchaseGroup",
    sections: [
      {
        id: "purchase-quotes",
        label: "app:nav.purchaseQuotes",
        path: "/purchase/quotes",
        icon: "FileMagnifyingGlass",
        permission: "purchase.request.read",
      },
      {
        id: "purchase-requests",
        label: "app:nav.purchaseRequests",
        path: "/purchase/requests",
        icon: "ListChecks",
        permission: "purchase.request.read",
      },
      {
        id: "purchase-orders",
        label: "app:nav.purchaseOrders",
        path: "/purchase/orders",
        icon: "ShoppingCart",
        permission: "purchase.order.read",
      },
      {
        id: "goods-receipts",
        label: "app:nav.purchaseReceiptApproval",
        path: "/purchase/receipts",
        icon: "CheckCircle",
        permission: "purchase.receipt.read",
      },
    ],
  },
  {
    id: "master",
    label: "app:nav.master",
    sections: [
      {
        id: "parts",
        label: "app:nav.parts",
        path: "/master/parts",
        icon: "Package",
        permission: "master.part.read",
      },
      {
        id: "services",
        label: "app:nav.services",
        path: "/master/services",
        icon: "Wrench",
        permission: "master.service.read",
      },
      {
        id: "customers",
        label: "app:nav.customers",
        path: "/master/customers",
        icon: "UsersThree",
        permission: "master.customer.read",
      },
      {
        id: "suppliers",
        label: "app:nav.suppliers",
        path: "/master/suppliers",
        icon: "Truck",
        permission: "master.supplier.read",
      },
      {
        id: "machines",
        label: "app:nav.machines",
        path: "/master/machines",
        icon: "Cpu",
        permission: "master.machine.read",
      },
      {
        id: "positions",
        label: "app:nav.positions",
        path: "/master/positions",
        icon: "UsersThree",
        permission: "master.reference.read",
      },
      {
        id: "branches",
        label: "app:nav.branches",
        path: "/master/branches",
        icon: "Buildings",
        permission: "master.branch.read",
      },
      {
        id: "users",
        label: "app:nav.users",
        path: "/master/users",
        icon: "UserCircle",
        permission: "master.user.read",
      },
      {
        id: "roles",
        label: "app:nav.roles",
        path: "/master/roles",
        icon: "ShieldCheck",
        permission: "master.role.read",
      },
      {
        id: "references",
        label: "app:nav.references",
        path: "/master/references",
        icon: "ListBullets",
        permission: "master.reference.read",
      },
    ],
  },
  {
    id: "warehouse",
    label: "app:nav.warehouseGroup",
    sections: [
      {
        id: "inventory",
        label: "app:nav.inventory",
        path: "/inventory",
        icon: "Warehouse",
        permission: "inventory.stock.read",
      },
      {
        id: "tasks",
        label: "app:nav.tasks",
        path: "/warehouse/tasks",
        icon: "ClipboardText",
        permission: "warehouse.movement.read",
      },
      {
        id: "warehouse-returns",
        label: "app:nav.warehouseReturns",
        path: "/warehouse/returns",
        icon: "ArrowUUpLeft",
        permission: "warehouse.movement.read",
      },
      {
        id: "movements",
        label: "app:nav.movements",
        path: "/warehouse/movements",
        icon: "ArrowsDownUp",
        permission: "warehouse.movement.read",
      },
      {
        id: "receipts",
        label: "app:nav.warehouseReceipts",
        path: "/warehouse/receipts",
        icon: "Package",
        permission: "warehouse.receipt.write",
      },
      {
        id: "transfers",
        label: "app:nav.transfers",
        path: "/warehouse/transfers",
        icon: "ArrowsLeftRight",
        permission: "warehouse.transfer.read",
      },
      {
        id: "opname",
        label: "app:nav.opname",
        path: "/warehouse/opname",
        icon: "ClipboardText",
        permission: "warehouse.opname.read",
      },
    ],
  },
  {
    id: "accounting",
    label: "app:nav.accountingGroup",
    sections: [
      {
        id: "invoices",
        label: "app:nav.invoices",
        path: "/accounting/invoices",
        icon: "FileText",
        permission: "accounting.invoice.read",
      },
      {
        id: "payables",
        label: "app:nav.payables",
        path: "/accounting/payables",
        icon: "ShoppingCart",
        permission: "accounting.payable.read",
      },
      {
        id: "reimbursements",
        label: "app:nav.reimbursements",
        path: "/accounting/reimbursements",
        icon: "Receipt",
        permission: ["accounting.reimbursement.read", "reimbursement.claim.write"],
      },
      {
        id: "accounting-report",
        label: "app:nav.accountingReport",
        path: "/accounting/report",
        icon: "ChartLine",
        permission: "accounting.report.read",
      },
    ],
  },
  {
    id: "settings",
    label: "app:nav.settingsGroup",
    sections: [
      {
        id: "settings",
        label: "app:nav.settings",
        path: "/settings",
        icon: "GearSix",
        // Superadmin (semua) atau PPIC (overhead pabrik saja).
        permission: ["settings.config.manage", "settings.overhead.manage"],
      },
    ],
  },
  // new:module nav
  {
    id: "developer",
    label: "app:nav.developer",
    sections: [
      { id: "design-system", label: "app:nav.gallery", path: "/design-system", icon: "Palette" },
    ],
  },
];

const icons: Record<string, Icon> = {
  Blueprint,
  Receipt,
  ArrowUUpLeft,
  FileText,
  Calculator,
  ArrowsDownUp,
  ArrowsLeftRight,
  Warehouse,
  Buildings,
  ClipboardText,
  ListChecks,
  Cpu,
  Factory,
  Folders,
  Gauge,
  GearSix,
  ListBullets,
  Package,
  Palette,
  ShieldCheck,
  SquaresFour,
  Television,
  Truck,
  UserCircle,
  UsersThree,
  Wrench,
  ChartLine,
  ShoppingCart,
  ClockCounterClockwise,
};

export function navIcon(name: string | undefined): Icon {
  return (name && icons[name]) || Question;
}

export function renderNavIcon(
  name: string | undefined,
  size = 18,
  options?: { active?: boolean },
): ReactNode {
  const Glyph = (name && icons[name]) || Question;
  return <Glyph size={size} weight={options?.active ? "fill" : "regular"} />;
}
