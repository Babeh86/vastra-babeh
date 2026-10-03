import { useAuth } from "./useAuth";

/**
 * Boolean permission check, for gating a widget/action inline rather than
 * swapping in a fallback (see `RequirePermission` for that case — this hook
 * mirrors its same `"*"`-wildcard rule).
 */
export function useHasPermission(code?: string | string[]): boolean {
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  if (!code) return true;
  if (permissions.includes("*")) return true;
  return Array.isArray(code)
    ? code.some((permission) => permissions.includes(permission))
    : permissions.includes(code);
}
