import { defineConfig, devices } from "@playwright/test";

const port = 4179;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "mobile-chrome", use: devices["Pixel 7"] },
    { name: "mobile-safari", use: devices["iPhone 15"] },
  ],
  webServer: {
    command: "node examples/vanilla-html/server.mjs",
    url: `http://localhost:${port}/`,
    env: { PORT: String(port), DATABASE: ":memory:", DPDP_SECRET: "e2e-secret-".repeat(4) },
    reuseExistingServer: false,
  },
});
