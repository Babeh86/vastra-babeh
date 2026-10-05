/**
 * Akun yang ditawarkan di layar masuk saat mode mock. Harus sama dengan
 * `DEMO_USERS` di `mocks/master/users.mock.ts` — tapi file ini tidak mengimpornya,
 * karena UI tidak boleh menyentuh mocks/. `key` menunjuk teks `app:demo.<key>.label|desc`.
 */
const PASSWORD = "demo123";
const keys = [
  "admin",
  "sales",
  "salesmgr",
  "wh-jakarta",
  "accounting",
  "purchasing",
  "purchmgr",
  "engineering",
  "engmgr",
  "ppic",
  "production",
  "sales-surabaya",
  "salesmgr-surabaya",
  "wh-surabaya",
  "accounting-surabaya",
  "sales-medan",
  "salesmgr-medan",
  "wh-medan",
  "accounting-medan",
] as const;

export const demoAccounts = keys.map((key) => ({ key, email: `${key}@demo.id`, password: PASSWORD }));
