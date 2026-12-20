import { defineConfig } from "@playwright/test"
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  use: { baseURL: "http://localhost:4317", channel: process.env.CHROME_CHANNEL || "chrome" },
  webServer: {command:"npm run preview",url:"http://localhost:4317",reuseExistingServer:true},
})
