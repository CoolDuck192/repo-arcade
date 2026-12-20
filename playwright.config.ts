import { defineConfig } from "@playwright/test"
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  use: { baseURL: process.env.ARCADE_TEST_URL || "http://localhost:4317", channel: process.env.CHROME_CHANNEL || "chrome" },
  webServer: process.env.ARCADE_TEST_URL ? undefined : {command:"npm run preview",url:"http://localhost:4317",reuseExistingServer:true},
})
