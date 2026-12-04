import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { appRoot, basePath } from "./src/app-path";
// Use an installed Chrome when available; CI installs Playwright Chromium.
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: basePath
    ? ["**/pages.spec.ts", "**/u5-finish-offline.spec.ts"]
    : "**/*.spec.ts",
  testIgnore: basePath ? [] : "**/pages.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: existsSync(chrome) ? chrome : undefined },
  },
  webServer: {
    command: "npm run build && npm start -- --port 4173",
    env: { KITCHENOPS_TEST_FIXTURES: basePath ? "0" : "1" },
    url: "http://127.0.0.1:4173" + appRoot,
    timeout: 180000,
    reuseExistingServer: false,
  },
});
