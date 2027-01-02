import { defineConfig, devices } from "@playwright/test";

const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests",
  // bun test が拾う *.test.ts / *.spec.ts と分ける
  testMatch: "**/*.e2e.ts",
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: isCi ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // reuseExistingServer を false にするのは、開発用の DB につながった dev:api を使わないため
  webServer: [
    {
      command: "bun api-server.ts",
      url: "http://localhost:8787/api/health",
      reuseExistingServer: false,
    },
    {
      command: "bun run --cwd ../apps/web dev --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: false,
    },
  ],
});
