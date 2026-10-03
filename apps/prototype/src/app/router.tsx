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
const page = <T extends Record<string, React.ComponentType>>(load: () => Promise<T>, name: keyof T) =>
  lazy(() => load().then((m) => ({ default: m[name] as React.ComponentType })));

const LoginPage = page(() => import("../pages/LoginPage"), "LoginPage");
const HomePage = page(() => import("../pages/HomePage"), "HomePage");
const CustomersPage = page(() => import("../features/customers/pages/CustomersPage"), "CustomersPage");
const WorkOrdersPage = page(() => import("../features/manufacturing/pages/WorkOrdersPage"), "WorkOrdersPage");
const WorkOrderPage = page(() => import("../features/manufacturing/pages/WorkOrderPage"), "WorkOrderPage");
const OperatorTerminalPage = page(() => import("../features/manufacturing/pages/OperatorTerminalPage"), "OperatorTerminalPage");
const ShopFloorPage = page(() => import("../features/manufacturing/pages/ShopFloorPage"), "ShopFloorPage");
const AndonPage = page(() => import("../features/manufacturing/pages/AndonPage"), "AndonPage");
const QualityPage = page(() => import("../features/manufacturing/pages/QualityPage"), "QualityPage");
const BatchPage = page(() => import("../features/manufacturing/pages/BatchPage"), "BatchPage");
// new:module pages
const DesignSystemPage = page(() => import("../features/design-system/pages/DesignSystemPage"), "DesignSystemPage");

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
      <Route element={<AppFrame />}>
        <Route index element={<HomePage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="manufacturing">
          <Route path="work-orders" element={<WorkOrdersPage />} />
          <Route path="work-orders/:id" element={<WorkOrderPage />} />
          <Route path="terminal" element={<OperatorTerminalPage />} />
          <Route path="shop-floor" element={<ShopFloorPage />} />
          <Route path="andon" element={<AndonPage />} />
          <Route path="quality" element={<QualityPage />} />
          <Route path="batches" element={<BatchPage />} />
        </Route>
        {/* new:module routes */}
        <Route path="design-system" element={<DesignSystemPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
