import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke test — MANUAL only (`pnpm test:e2e`), never in a hook or `pnpm check`,
 * so it never slows development. Run it after pulling components from another
 * repo, before a client demo (`demo-prep`), and before deploying.
 *
 * Reuses a running `pnpm dev` (port 5180) if there is one; otherwise starts it.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [["list"]],
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:5180",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:5180",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
