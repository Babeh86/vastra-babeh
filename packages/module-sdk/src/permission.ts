import type { ModuleId } from "./module";

/**
 * A permission code.
 *
 * The canonical shape is a flat string `{domain}.{objek}.{aksi}` — the same
 * string the backend stores in `users.permissions` and carries in the JWT
 * claims.
 *
 * This replaces an earlier `Permission` interface of
 * `{ moduleId, action, resource }`. Three different spellings of a permission
 * were in circulation at once — that object here, a flat string in the
 * database, and a comment in `000002_create_users_table.up.sql` pointing at a
 * frontend `roles.ts` that never existed. Anything that has to be translated
 * between three shapes eventually gets translated wrongly, and an
 * authorization check is the last place to discover that.
 */
export type PermissionCode = `${string}.${string}.${string}`;

/**
 * How far a permission reaches across rows.
 *
 * Scope is not a property of the user alone: the same role reaches different
 * rows in different companies. It is resolved server-side, in the repository,
 * together with the `tenant_id` filter — never in the browser.
 */
export type PermissionScope = "all" | "unit" | "unit_children" | "own";

/** A permission as granted to a role: the code plus how far it reaches. */
export interface PermissionGrant {
  code: PermissionCode;
  scope: PermissionScope;
}

/**
 * Builds a permission code from its parts, for call sites that hold a
 * `ModuleId` rather than a literal.
 *
 * Note what this does NOT do: it does not check the permission. Enforcement
 * lives in two places on the server and both are required — chi
 * middleware checks object and action before the handler runs, the repository
 * applies row scope. A permission that only rides in the JWT claims with
 * nothing checking it is not authorization, and a check performed only in the
 * browser is not authorization either. Frontend code uses these codes to
 * decide what to *render*, which is a different question from what is
 * *allowed*.
 */
export function permissionCode(
  domain: ModuleId | "core",
  object: string,
  action: string,
): PermissionCode {
  return `${domain}.${object}.${action}`;
}
