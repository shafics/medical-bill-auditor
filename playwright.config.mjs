import { defineConfig } from "@playwright/test";
const baseURL = process.env.TEST_ORIGIN || "http://127.0.0.1:4307";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.mjs",
  timeout: 40000,
  expect: { timeout: 6000 },
  workers: 2,
  reporter: "line",
  use: { baseURL, acceptDownloads: true },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: process.env.CHROME_BIN
          ? { executablePath: process.env.CHROME_BIN }
          : {},
      },
    },
    ...(process.env.FULL_MATRIX
      ? ["firefox", "webkit"].map((browserName) => ({
          name: browserName,
          use: { browserName },
        }))
      : []),
  ],
  webServer: process.env.TEST_ORIGIN
    ? undefined
    : {
        command: "node scripts/serve.mjs",
        url: baseURL + "/skills/medical-bills",
        reuseExistingServer: false,
      },
});
