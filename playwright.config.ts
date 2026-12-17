import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.SQUARELARK_TEST_PORT ?? 3140);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("SQUARELARK_TEST_PORT must be an integer between 1 and 65535");
}
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  workers: 2,
  fullyParallel: true,
  reporter: process.env.CI ? "line" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "phone-chromium", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } } },
    { name: "tablet-webkit", use: { ...devices["iPad Mini landscape"], viewport: { width: 1024, height: 768 } } },
  ],
  webServer: {
    command: `python scripts/serve.py ${port} --directory out`,
    url: baseURL,
    timeout: 120_000,
  },
});
