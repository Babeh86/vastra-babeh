import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@ozwals/auth";
import { LoadingState } from "@ozwals/platform-ui";
import { MainLayout } from "./MainLayout";

/**
 * Tiap halaman di-lazy-load: kode halaman (dan library berat yang hanya ia
 * pakai — chart, kalender, gantt) baru diunduh saat halamannya dibuka.
 *
 * Modul baru: tambah satu `lazy(...)` di sini, satu `<Route>` di bawah, dan
 * satu entri menu di navigation.tsx.
 */
const page = <T extends Record<string, React.ComponentType>>(
  load: () => Promise<T>,
  name: keyof T,
) => lazy(() => load().then((m) => ({ default: m[name] as React.ComponentType })));

const LoginPage = page(() => import("../pages/LoginPage"), "LoginPage");
const HomePage = page(() => import("../pages/HomePage"), "HomePage");
const PartsPage = page(() => import("../features/master/pages/PartsPage"), "PartsPage");
const ServicesPage = page(() => import("../features/master/pages/ServicesPage"), "ServicesPage");
const CustomersPage = page(() => import("../features/master/pages/PartnersPage"), "CustomersPage");
const SuppliersPage = page(() => import("../features/master/pages/PartnersPage"), "SuppliersPage");
const MachinesPage = page(() => import("../features/master/pages/MachinesPage"), "MachinesPage");
const PositionsPage = page(() => import("../features/master/pages/PositionsPage"), "PositionsPage");
const BranchesPage = page(() => import("../features/master/pages/BranchesPage"), "BranchesPage");
const UsersPage = page(() => import("../features/master/pages/UsersPage"), "UsersPage");
const RolesPage = page(() => import("../features/master/pages/RolesPage"), "RolesPage");
const ReferencesPage = page(
  () => import("../features/master/pages/ReferencesPage"),
  "ReferencesPage",
);
const SettingsPage = page(() => import("../features/settings/pages/SettingsPage"), "SettingsPage");
const QuotationsPage = page(
  () => import("../features/sales/pages/QuotationsPage"),
  "QuotationsPage",
);
const QuotationPage = page(() => import("../features/sales/pages/QuotationPage"), "QuotationPage");
const EstimatesPage = page(
  () => import("../features/engineering/pages/EstimatesPage"),
  "EstimatesPage",
);
const EstimatePage = page(
  () => import("../features/engineering/pages/EstimatePage"),
  "EstimatePage",
);
const OrdersPage = page(() => import("../features/sales/pages/OrdersPage"), "OrdersPage");
const OrderPage = page(() => import("../features/sales/pages/OrderPage"), "OrderPage");
const DeliveriesPage = page(
  () => import("../features/sales/pages/DeliveriesPage"),
  "DeliveriesPage",
);
const DeliveryPage = page(() => import("../features/sales/pages/DeliveryPage"), "DeliveryPage");
const ReturnsPage = page(() => import("../features/sales/pages/ReturnsPage"), "ReturnsPage");
const CustomerPage = page(() => import("../features/sales/pages/CustomerPage"), "CustomerPage");
const PriceRequestsPage = page(
  () => import("../features/sales/pages/PriceRequestsPage"),
  "PriceRequestsPage",
);
const InventoryPage = page(
  () => import("../features/inventory/pages/InventoryPage"),
  "InventoryPage",
);
const InventoryItemPage = page(
  () => import("../features/inventory/pages/InventoryItemPage"),
  "InventoryItemPage",
);
const MovementsPage = page(
  () => import("../features/warehouse/pages/MovementsPage"),
  "MovementsPage",
);
const TransfersPage = page(
  () => import("../features/warehouse/pages/TransfersPage"),
  "TransfersPage",
);
const OpnamesPage = page(() => import("../features/warehouse/pages/OpnamesPage"), "OpnamesPage");
const OpnamePage = page(() => import("../features/warehouse/pages/OpnamePage"), "OpnamePage");
const WarehouseTasksPage = page(() => import("../features/warehouse/pages/WarehouseTasksPage"), "WarehouseTasksPage");
const WarehouseBonPage = page(() => import("../features/warehouse/pages/WarehouseBonPage"), "WarehouseBonPage");
const VendorReturnsPage = page(() => import("../features/warehouse/pages/VendorReturnsPage"), "VendorReturnsPage");
const VendorReturnPage = page(() => import("../features/warehouse/pages/VendorReturnPage"), "VendorReturnPage");
// PPIC
const PpicOrderRequestsPage = page(
  () => import("../features/ppic/pages/PpicOrderRequestsPage"),
  "PpicOrderRequestsPage",
);
const PpicOrderRequestPage = page(
  () => import("../features/ppic/pages/PpicOrderRequestPage"),
  "PpicOrderRequestPage",
);
const PpicWorkOrdersPage = page(
  () => import("../features/ppic/pages/PpicWorkOrdersPage"),
  "PpicWorkOrdersPage",
);
const PpicSchedulePage = page(
  () => import("../features/ppic/pages/PpicSchedulePage"),
  "PpicSchedulePage",
);
const PpicTrackingPage = page(
  () => import("../features/ppic/pages/PpicTrackingPage"),
  "PpicTrackingPage",
);
const PpicBonsPage = page(() => import("../features/ppic/pages/PpicBonsPage"), "PpicBonsPage");
const PpicBonPage = page(() => import("../features/ppic/pages/PpicBonPage"), "PpicBonPage");
const PpicPurchaseNeedsPage = page(
  () => import("../features/ppic/pages/PpicPurchaseNeedsPage"),
  "PpicPurchaseNeedsPage",
);
const PpicInventoryPage = page(
  () => import("../features/ppic/pages/PpicInventoryPage"),
  "PpicInventoryPage",
);
// Production
const ProductionWorkOrdersPage = page(
  () => import("../features/production/pages/ProductionWorkOrdersPage"),
  "ProductionWorkOrdersPage",
);
const ProductionWorkOrderPage = page(
  () => import("../features/production/pages/ProductionWorkOrderPage"),
  "ProductionWorkOrderPage",
);
const ProductionMachinesPage = page(
  () => import("../features/production/pages/ProductionMachinesPage"),
  "ProductionMachinesPage",
);
const ProductionAndonPage = page(
  () => import("../features/production/pages/ProductionAndonPage"),
  "ProductionAndonPage",
);
// Purchase
const PurchaseRequestsPage = page(
  () => import("../features/purchase/pages/PurchaseRequestsPage"),
  "PurchaseRequestsPage",
);
const PurchaseRequestPage = page(
  () => import("../features/purchase/pages/PurchaseRequestPage"),
  "PurchaseRequestPage",
);
const QuoteTerminalPage = page(() => import("../features/purchase/pages/QuoteTerminalPage"), "QuoteTerminalPage");
const QuoteTerminalDetailPage = page(() => import("../features/purchase/pages/QuoteTerminalDetailPage"), "QuoteTerminalDetailPage");
const PublicQuotePage = page(() => import("../features/purchase/pages/PublicQuotePage"), "PublicQuotePage");
const PurchaseOrderPage = page(() => import("../features/purchase/pages/PurchaseOrderPage"), "PurchaseOrderPage");
const PurchaseOrdersPage = page(
  () => import("../features/purchase/pages/PurchaseOrdersPage"),
  "PurchaseOrdersPage",
);
const GoodsReceiptsPage = page(
  () => import("../features/purchase/pages/GoodsReceiptsPage"),
  "GoodsReceiptsPage",
);
const WarehouseReceiptsPage = page(
  () => import("../features/warehouse/pages/WarehouseReceiptsPage"),
  "WarehouseReceiptsPage",
);
const BonSimpanPage = page(
  () => import("../features/warehouse/pages/BonSimpanPage"),
  "BonSimpanPage",
);
const GoodsReceiptPage = page(
  () => import("../features/purchase/pages/GoodsReceiptPage"),
  "GoodsReceiptPage",
);
// Accounting
const InvoicesPage = page(
  () => import("../features/accounting/pages/InvoicesPage"),
  "InvoicesPage",
);
const PayablesPage = page(
  () => import("../features/accounting/pages/PayablesPage"),
  "PayablesPage",
);
const PayablePage = page(
  () => import("../features/accounting/pages/PayablePage"),
  "PayablePage",
);
const ReimbursementsPage = page(
  () => import("../features/accounting/pages/ReimbursementsPage"),
  "ReimbursementsPage",
);
const AccountingReportPage = page(
  () => import("../features/accounting/pages/AccountingReportPage"),
  "AccountingReportPage",
);
// Dashboard
const DashboardPage = page(
  () => import("../features/dashboard/pages/DashboardPage"),
  "DashboardPage",
);
const NotificationsPage = page(
  () => import("../features/dashboard/pages/NotificationsPage"),
  "NotificationsPage",
);
const AuditPage = page(() => import("../features/dashboard/pages/AuditPage"), "AuditPage");
// new:module pages
const DesignSystemPage = page(
  () => import("../features/design-system/pages/DesignSystemPage"),
  "DesignSystemPage",
);

function AppFrame() {
  return (
    <ProtectedRoute>
      <MainLayout>
        {/* Suspense di dalam layout: sidebar & header tetap diam saat halaman dimuat. */}
        <Suspense fallback={<LoadingState variant="page" />}>
          <Outlet />
        </Suspense>
      </MainLayout>
    </ProtectedRoute>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <Suspense fallback={null}>
            <LoginPage />
          </Suspense>
        }
      />
      <Route
        path="/vendor/quote/:token"
        element={
          <Suspense fallback={null}>
            <PublicQuotePage />
          </Suspense>
        }
      />
      <Route element={<AppFrame />}>
        <Route index element={<DashboardPage />} />
        <Route path="home" element={<HomePage />} />
        <Route path="dashboard">
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
        <Route path="master">
          <Route path="parts" element={<PartsPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="suppliers" element={<SuppliersPage />} />
          <Route path="machines" element={<MachinesPage />} />
          <Route path="positions" element={<PositionsPage />} />
          <Route path="branches" element={<BranchesPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="references" element={<ReferencesPage />} />
        </Route>
        <Route path="settings" element={<SettingsPage />} />
        <Route path="sales">
          <Route path="quotations" element={<QuotationsPage />} />
          <Route path="quotations/new" element={<QuotationPage />} />
          <Route path="quotations/:id" element={<QuotationPage />} />
          <Route path="price-requests" element={<PriceRequestsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderPage />} />
          <Route path="deliveries" element={<DeliveriesPage />} />
          <Route path="deliveries/:id" element={<DeliveryPage />} />
          <Route path="returns" element={<ReturnsPage />} />
          <Route path="customers/:id" element={<CustomerPage />} />
        </Route>
        <Route path="engineering">
          <Route path="estimates" element={<EstimatesPage />} />
          <Route path="estimates/:id" element={<EstimatePage />} />
        </Route>
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="inventory/:partId" element={<InventoryItemPage />} />
        <Route path="warehouse">
          <Route path="movements" element={<MovementsPage />} />
          <Route path="transfers" element={<TransfersPage />} />
          <Route path="opname" element={<OpnamesPage />} />
          <Route path="opname/:id" element={<OpnamePage />} />
          <Route path="tasks" element={<WarehouseTasksPage />} />
          <Route path="receipts" element={<WarehouseReceiptsPage />} />
          <Route path="bon-simpan/:id" element={<BonSimpanPage />} />
          <Route path="bon-pengambilan/:id" element={<WarehouseBonPage />} />
          <Route path="returns" element={<VendorReturnsPage />} />
          <Route path="returns/:id" element={<VendorReturnPage />} />
        </Route>
        <Route path="ppic">
          <Route path="order-requests" element={<PpicOrderRequestsPage />} />
          <Route path="order-requests/:id" element={<PpicOrderRequestPage />} />
          <Route path="work-orders" element={<PpicWorkOrdersPage />} />
          <Route path="work-orders/:id" element={<PpicTrackingPage />} />
          <Route path="schedule" element={<PpicSchedulePage />} />
          <Route path="bons" element={<PpicBonsPage />} />
          <Route path="bons/:id" element={<PpicBonPage />} />
          <Route path="purchase-needs" element={<PpicPurchaseNeedsPage />} />
          <Route path="inventory" element={<PpicInventoryPage />} />
        </Route>
        <Route path="production">
          <Route path="work-orders" element={<ProductionWorkOrdersPage />} />
          <Route path="work-orders/:id" element={<ProductionWorkOrderPage />} />
          <Route path="machines" element={<ProductionMachinesPage />} />
          <Route path="andon" element={<ProductionAndonPage />} />
        </Route>
        <Route path="purchase">
          <Route path="requests" element={<PurchaseRequestsPage />} />
          <Route path="requests/:id" element={<PurchaseRequestPage />} />
          <Route path="quotes" element={<QuoteTerminalPage />} />
          <Route path="quotes/:id" element={<QuoteTerminalDetailPage />} />
          <Route path="orders" element={<PurchaseOrdersPage />} />
          <Route path="orders/:id" element={<PurchaseOrderPage />} />
          <Route path="receipts" element={<GoodsReceiptsPage />} />
          <Route path="receipts/:id" element={<GoodsReceiptPage />} />
        </Route>
        <Route path="accounting">
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="payables" element={<PayablesPage />} />
          <Route path="payables/:id" element={<PayablePage />} />
          <Route path="reimbursements" element={<ReimbursementsPage />} />
          <Route path="report" element={<AccountingReportPage />} />
        </Route>
        {/* new:module routes */}
        <Route path="design-system" element={<DesignSystemPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
