/**
 * Akun yang ditawarkan di layar masuk saat mode mock. Harus sama dengan
 * `mocks/users.ts` — tapi file ini tidak mengimpornya, karena UI tidak boleh
 * menyentuh mocks/. `key` menunjuk teks `app:demo.<key>.label|desc`.
 */
export const demoAccounts = [
  { key: "admin", email: "admin@demo.id", password: "demo123" },
  { key: "sales", email: "sales@demo.id", password: "demo123" },
  { key: "operator", email: "operator@demo.id", password: "demo123" },
  { key: "qc", email: "qc@demo.id", password: "demo123" },
] as const;
