/**
 * /master/roles, /master/users, GET /master/permissions.
 * Akun yang bisa login (`setDemoUsers`) diturunkan dari koleksi ini, jadi user yang
 * dibuat lewat UI langsung bisa masuk.
 */
import { createCollection, http, ok, requireAuth, setDemoUsers, type DemoUser, type Say } from "@ozwals/mock-server";
import { crudHandlers, emailField, required, uniqueCode, type FieldErrors } from "./crud";
import { BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA, branches } from "./branches.mock";
import { BUILT_IN_ROLES, PERMISSION_CATALOG, permissionGroups } from "./permissions";

export type RoleRow = { id: string; code: string; name: string; permissions: string[]; builtIn: boolean; status: "aktif" | "nonaktif"; createdAt: string };
export type UserRow = {
  id: string;
  name: string;
  email: string;
  roleId: string;
  branchId: string | null;
  password: string;
  status: "aktif" | "nonaktif";
  createdAt: string;
};

export const DEMO_PASSWORD = "demo123";
const T0 = "2026-01-01T00:00:00.000Z";

export const roles = createCollection<RoleRow>(
  // v2: izin peran Warehouse/Purchasing berubah (012). Versi baru agar peran lama di localStorage tidak dipakai.
  "master-roles",
  () => BUILT_IN_ROLES.map((r) => ({ id: `role-${r.code}`, ...r, builtIn: true, status: "aktif" as const, createdAt: T0 })),
  { searchFields: ["code", "name"], idPrefix: "role" },
);

/**
 * Akun demo yang tampil di layar login (urutan = kartu, dikelompokkan per cabang). Email =
 * `{key}@demo.id`. Samakan dengan core/demo-accounts.ts. `id` dipakai seed lain — jangan diubah.
 */
export const DEMO_USERS: { id: string; key: string; name: string; role: string; branchId: string | null }[] = [
  { id: "u-admin", key: "admin", name: "Admin Demo", role: "superadmin", branchId: null },
  // Jakarta (pusat & pabrik)
  { id: "u-sales", key: "sales", name: "Rina Kartika", role: "sales", branchId: BRANCH_JAKARTA },
  { id: "u-salesmgr", key: "salesmgr", name: "Bagus Prasetyo", role: "salesmgr", branchId: BRANCH_JAKARTA },
  { id: "u-wh-jakarta", key: "wh-jakarta", name: "Agus Santoso", role: "warehouse", branchId: BRANCH_JAKARTA },
  { id: "u-accounting", key: "accounting", name: "Sinta Dewi", role: "accounting_center", branchId: BRANCH_JAKARTA },
  { id: "u-purchasing", key: "purchasing", name: "Dewi Anggraini", role: "purchasing", branchId: BRANCH_JAKARTA },
  { id: "u-purchmgr", key: "purchmgr", name: "Hendra Wijaya", role: "purchmgr", branchId: BRANCH_JAKARTA },
  { id: "u-engineering", key: "engineering", name: "Fajar Nugroho", role: "engineering", branchId: BRANCH_JAKARTA },
  { id: "u-engmgr", key: "engmgr", name: "Yusuf Hidayat", role: "engmgr", branchId: BRANCH_JAKARTA },
  { id: "u-ppic", key: "ppic", name: "Lina Marlina", role: "ppic", branchId: BRANCH_JAKARTA },
  { id: "u-production", key: "production", name: "Wawan Setiawan", role: "production", branchId: BRANCH_JAKARTA },
  // Surabaya
  { id: "u-sales2", key: "sales-surabaya", name: "Dedi Kurniawan", role: "sales", branchId: BRANCH_SURABAYA },
  { id: "u-salesmgr-sby", key: "salesmgr-surabaya", name: "Andi Wirawan", role: "salesmgr", branchId: BRANCH_SURABAYA },
  { id: "u-wh-surabaya", key: "wh-surabaya", name: "Putri Rahayu", role: "warehouse", branchId: BRANCH_SURABAYA },
  { id: "u-accounting-sby", key: "accounting-surabaya", name: "Nanda Puspita", role: "accounting", branchId: BRANCH_SURABAYA },
  // Medan
  { id: "u-sales3", key: "sales-medan", name: "Maya Sari", role: "sales", branchId: BRANCH_MEDAN },
  { id: "u-salesmgr-mdn", key: "salesmgr-medan", name: "Rudi Siregar", role: "salesmgr", branchId: BRANCH_MEDAN },
  { id: "u-wh-medan", key: "wh-medan", name: "Rizky Ramadhan", role: "warehouse", branchId: BRANCH_MEDAN },
  { id: "u-accounting-mdn", key: "accounting-medan", name: "Lestari Nasution", role: "accounting", branchId: BRANCH_MEDAN },
];

export const users = createCollection<UserRow>(
  "master-users",
  () => DEMO_USERS.map((u) => ({ id: u.id, name: u.name, email: `${u.key}@demo.id`, roleId: `role-${u.role}`, branchId: u.branchId, password: DEMO_PASSWORD, status: "aktif" as const, createdAt: T0 })),
  { searchFields: ["name", "email"], idPrefix: "u" },
);

/** Akun login = user aktif + izin dari perannya. */
export function toDemoUsers(): DemoUser[] {
  return users
    .all()
    .filter((u) => u.status === "aktif")
    .map((u) => ({ id: u.id, name: u.name, email: u.email, password: u.password, permissions: roles.find(u.roleId)?.permissions ?? [] }));
}
const syncLogin = () => setDemoUsers(toDemoUsers());

const ALL_CODES = new Set(Object.values(PERMISSION_CATALOG).flat());

function validateRole(s: Say, body: Partial<RoleRow>, selfId?: string): FieldErrors {
  const errors = required(s, uniqueCode(roles, s, body.code, selfId), "name", body.name);
  const bad = (body.permissions ?? []).filter((c) => c !== "*" && !ALL_CODES.has(c));
  if (bad.length) errors.permissions = [s(`Izin tidak dikenal: ${bad.join(", ")}`, `Unknown permission: ${bad.join(", ")}`)];
  return errors;
}

function validateUser(s: Say, body: Partial<UserRow>, selfId: string | undefined, actor: DemoUser): FieldErrors {
  const errors: FieldErrors = {};
  required(s, errors, "name", body.name);
  if (!body.email?.trim()) errors.email = [s("Email wajib diisi.", "Email is required.")];
  else {
    emailField(s, errors, "email", body.email);
    if (users.all().some((u) => u.email.toLowerCase() === body.email!.toLowerCase() && u.id !== selfId)) errors.email = [s("Email sudah dipakai.", "Email is already in use.")];
  }
  if (!roles.find(body.roleId ?? "")) errors.roleId = [s("Peran wajib dipilih.", "Role is required.")];
  if (body.branchId && !branches.find(body.branchId)) errors.branchId = [s("Cabang tidak ditemukan.", "Branch not found.")];
  if (!selfId && !body.password) errors.password = [s("Kata sandi wajib untuk user baru.", "Password is required for a new user.")];
  // Hanya Superadmin yang boleh mengubah peran (PRD §3).
  const before = selfId ? users.find(selfId) : undefined;
  if (before && before.roleId !== body.roleId && !actor.permissions.includes("*")) {
    errors.roleId = [s("Hanya Superadmin yang boleh mengubah peran.", "Only Superadmin may change a role.")];
  }
  return errors;
}

export function userHandlers(base: string) {
  return [
    /** Profil user yang masuk: cabang & peran — dipakai UI untuk default filter cabang. */
    http.get(`${base}/master/me`, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const u = users.find(guard.user.id);
      return ok({ id: guard.user.id, name: u?.name ?? guard.user.name, email: guard.user.email, roleId: u?.roleId ?? null, branchId: u?.branchId ?? null, isSuperadmin: guard.user.permissions.includes("*") });
    }),
    http.get(`${base}/master/permissions`, ({ request }) => {
      const guard = requireAuth(request, "master.role.read");
      return guard.response ?? ok(permissionGroups());
    }),
    ...crudHandlers<RoleRow>({
      url: `${base}/master/roles`,
      collection: roles,
      permission: { read: "master.role.read", write: "master.role.write" },
      notFoundMessage: ["Peran tidak ditemukan.", "Role not found."],
      validate: (s, body, selfId) => validateRole(s, body, selfId),
      normalize: (body, selfId) => ({ ...body, builtIn: selfId ? (roles.find(selfId)?.builtIn ?? false) : false }),
      blockDelete: (row, s) =>
        row.builtIn
          ? { code: "role_built_in", message: s("Peran bawaan tidak bisa dihapus.", "Built-in roles cannot be deleted.") }
          : users.all().some((u) => u.roleId === row.id)
            ? { code: "role_in_use", message: s("Peran masih dipakai user.", "Role is still assigned to users.") }
            : null,
      afterChange: syncLogin,
    }),
    ...crudHandlers<UserRow>({
      url: `${base}/master/users`,
      collection: users,
      permission: { read: "master.user.read", write: "master.user.write" },
      notFoundMessage: ["User tidak ditemukan.", "User not found."],
      validate: validateUser,
      normalize: (body, selfId) => ({ ...body, branchId: body.branchId || null, password: body.password || (selfId ? users.find(selfId)?.password : undefined) }),
      present: (row) => {
        const { password, ...rest } = row;
        void password;
        return rest;
      },
      blockDelete: (row, s) => (row.id === "u-admin" ? { code: "user_protected", message: s("Akun admin demo tidak bisa dihapus.", "The demo admin account cannot be deleted.") } : null),
      afterChange: syncLogin,
    }),
  ];
}
