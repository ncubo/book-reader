import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://localhost:1420",
    channel: "chrome",
    viewport: { width: 1080, height: 840 },
    screenshot: "only-on-failure",
  },
  webServer: { command: "npm run dev", url: "http://localhost:1420", reuseExistingServer: true },
})
