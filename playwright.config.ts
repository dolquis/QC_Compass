import { defineConfig, devices } from "@playwright/test";

const localOrigin = "http://127.0.0.1:4280";

export default defineConfig({
  testDir: "./tests/browser",
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: localOrigin,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
      },
    },
    {
      name: "edge",
      use: {
        ...devices["Desktop Chrome"],
        channel: "msedge",
      },
    },
  ],
  webServer: {
    command: "pnpm build:desktop && pnpm serve:local --no-open",
    url: `${localOrigin}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
