import { defineConfig } from "@playwright/test";

const sizes = [[768, 1024], [1024, 768], [820, 1180], [1180, 820]];

export default defineConfig({
  testDir: ".",
  testMatch: "tablet.spec.ts",
  outputDir: "../../test-results/evaluation",
  timeout: 180_000,
  workers: 2,
  reporter: [["list"], ["json", { outputFile: "../../test-results/evaluation-report.json" }]],
  use: {
    baseURL: "http://127.0.0.1:3140",
    hasTouch: true,
    locale: "en-US",
    timezoneId: "UTC",
    trace: "retain-on-failure",
  },
  projects: ["chromium", "webkit"].flatMap(browserName => sizes.map(([width, height]) => ({
    name: `${browserName}-${width}x${height}`,
    use: { browserName: browserName as "chromium" | "webkit", viewport: { width, height } },
  }))),
  webServer: {
    command: "python scripts/serve.py 3140 --directory out",
    cwd: "../..",
    url: "http://127.0.0.1:3140",
    timeout: 120_000,
  },
});
