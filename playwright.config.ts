import { defineConfig } from "@playwright/test"

const appUrl = "http://127.0.0.1:4173"
const apiUrl = "http://127.0.0.1:4174"

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: appUrl,
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node e2e/start-api.mjs",
      env: { NOTES_TEST_API_PORT: new URL(apiUrl).port },
      url: `${apiUrl}/notes`,
      gracefulShutdown: {
        signal: "SIGTERM",
        timeout: 5000,
      },
    },
    {
      command:
        "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
      env: { API_URL: apiUrl },
      url: appUrl,
    },
  ],
})
