import { defineConfig, devices } from "@playwright/test";

const port = 3140;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  workers: 2,
  use: { baseURL },
  projects: [
    { name: "phone-chromium", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } } },
    { name: "tablet-webkit", use: { ...devices["iPad Mini landscape"], viewport: { width: 1024, height: 768 } } },
  ],
  webServer: {
    command: `python -m http.server ${port} --bind 127.0.0.1 --directory out`,
    url: baseURL,
    timeout: 120_000,
  },
});
