/**
 * Mock of backend's auth endpoints, same paths and shapes `@ozwals/auth` and
 * `@ozwals/api-client` already call:
 *
 *   POST /auth/login    { email, password } → { accessToken }
 *   GET  /auth/me       → { id, email, name, permissions }
 *   POST /auth/refresh  → { accessToken }   (the "HttpOnly cookie" is a localStorage key here)
 *   POST /auth/logout   → 204
 *
 * Handlers call `requireAuth` / `requirePermission` so a prototype shows the
 * real 401 → refresh → retry and 403 behaviour, not an always-open door.
 */
import { http } from "msw";
import { fail, noContent, ok } from "./envelope";
import { say } from "./locale";

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  password: string;
  /** `{domain}.{object}.{action}` codes; `"*"` grants everything. */
  permissions: string[];
}

const SESSION_KEY = "ozp-mock:session";
const tokens = new Map<string, string>(); // accessToken → userId
let users: DemoUser[] = [];

export function setDemoUsers(list: DemoUser[]) {
  users = list;
}

export function getDemoUsers(): readonly DemoUser[] {
  return users;
}

function issueToken(userId: string): string {
  const token = `mock-at-${userId}-${Math.random().toString(36).slice(2)}`;
  tokens.set(token, userId);
  return token;
}

function sessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function setSession(userId: string | null) {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore — the session simply will not survive a reload
  }
}

/** The signed-in demo user for this request, or null. */
export function currentUser(request: Request): DemoUser | null {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const userId = tokens.get(token);
  return users.find((u) => u.id === userId) ?? null;
}

export function hasPermission(user: DemoUser, permission: string): boolean {
  return user.permissions.some((p) => {
    if (p === "*" || p === permission) return true;
    // `sales.*` grants `sales.order.read`
    return p.endsWith(".*") && permission.startsWith(p.slice(0, -1));
  });
}

type Guarded = { user: DemoUser; response?: undefined } | { user?: undefined; response: Response };

/** Returns `{ user }`, or `{ response }` (401/403) to return as-is from the handler. */
export function requireAuth(request: Request, permission?: string): Guarded {
  const s = say(request);
  const user = currentUser(request);
  if (!user) return { response: fail(401, "unauthenticated", s("Sesi berakhir, silakan masuk lagi.", "Your session has ended, please sign in again.")) };
  if (permission && !hasPermission(user, permission)) {
    return { response: fail(403, "forbidden", s("Anda tidak punya akses untuk tindakan ini.", "You do not have access to this action.")) };
  }
  return { user };
}

export function authHandlers(basePath: string) {
  return [
    http.post(`${basePath}/auth/login`, async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
      const user = users.find((u) => u.email.toLowerCase() === (body.email ?? "").toLowerCase());
      if (!user || user.password !== body.password) {
        return fail(401, "invalid_credentials", say(request)("Email atau kata sandi salah.", "Incorrect email or password."));
      }
      setSession(user.id);
      return ok({ accessToken: issueToken(user.id) });
    }),

    http.get(`${basePath}/auth/me`, ({ request }) => {
      const user = currentUser(request);
      if (!user) return fail(401, "unauthenticated", say(request)("Belum masuk.", "Not signed in."));
      const { password: _password, ...me } = user;
      return ok(me);
    }),

    http.post(`${basePath}/auth/refresh`, ({ request }) => {
      const userId = sessionUserId();
      if (!userId || !users.some((u) => u.id === userId)) {
        return fail(401, "refresh_rejected", say(request)("Sesi tidak ditemukan.", "No session found."));
      }
      return ok({ accessToken: issueToken(userId) });
    }),

    http.post(`${basePath}/auth/logout`, () => {
      setSession(null);
      return noContent();
    }),
  ];
}
