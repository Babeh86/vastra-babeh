import type { ReactNode } from "react";
import type { PermissionCode } from "@ozwals/module-sdk";
import { useAuth } from "./useAuth";

export interface RequirePermissionProps {
  children: ReactNode;
  /**
   * Permission code in `{domain}.{objek}.{aksi}` form, as carried by
   * `GET /auth/me` and typed by `@ozwals/module-sdk`.
   */
  permission: PermissionCode;
  /**
   * Rendered instead of `children` when the current user lacks `permission`.
   * `packages/auth` doesn't depend on `packages/platform-ui`, so the host
   * app supplies its own forbidden-state UI here (e.g. platform-ui's
   * `ForbiddenState`) rather than this component rendering one itself.
   */
  fallback: ReactNode;
}

/**
 * Gates what is *rendered*, not what is *allowed*.
 *
 * Hiding a button is a courtesy to the user, never a control: the request it
 * would have sent can still be sent by hand. Authorization is enforced twice
 * on the server and both are required — chi middleware checks object and
 * action before the handler, and the repository applies row scope together
 * with the `tenant_id` filter. Never treat this component as the
 * reason an action is safe.
 *
 * A permission code of `"*"` (used by the local mock user) is treated as
 * "all permissions" — matches the mock-mode convention already used
 * elsewhere in `AuthContext`.
 */
export function RequirePermission({ children, permission, fallback }: RequirePermissionProps) {
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const allowed = permissions.includes("*") || permissions.includes(permission);

  if (!allowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
