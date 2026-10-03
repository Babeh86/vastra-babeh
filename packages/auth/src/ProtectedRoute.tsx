import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

export interface ProtectedRouteProps {
  children: ReactNode;
  /** Route to redirect unauthenticated users to. Defaults to `/login`. */
  redirectTo?: string;
}

export function ProtectedRoute({ children, redirectTo = "/login" }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    // Session restore (silent /auth/me on load) still in flight — render
    // nothing rather than bouncing to /login and immediately back.
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  return <>{children}</>;
}
