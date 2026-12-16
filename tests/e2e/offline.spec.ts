import { expect, test, type Page } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { readProgress } from "../fixtures/progress";

async function startTrail(page: Page) {
  await page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
  await page.getByTestId("continue-knight-trail").click();
}

test("production cache reloads and completes a saved explorer's mission offline", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("textbox").fill("Offline explorer");
  await page.getByTestId("create-profile").click();
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Switch profile: Offline explorer" })).toBeVisible();
  await startTrail(page);
  await page.getByRole("button", { name: "Queen", exact: true }).click();
  await expect(page.getByText(/That’s the queen/)).toBeVisible();
  await page.getByRole("button", { name: "Get a hint", exact: true }).click();
  await page.getByRole("button", { name: "Knight", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByTestId("square-d4").click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "The hungry knight", exact: true })).toBeVisible();
  await page.reload();
  await startTrail(page);
  await expect(page.getByRole("heading", { name: "The hungry knight", exact: true })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance])).toEqual([
    ["wrong-answer", "independent"], ["solved", "hinted"], ["solved", "demonstrated"],
  ]);
});

test("new production assets wait for old windows to close and preserve IndexedDB progress", async ({ context, page }) => {
  let generation = 1;
  const root = resolve("out");
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url!, "http://localhost").pathname);
      const file = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
      if (!file.startsWith(root + sep)) { response.writeHead(403); response.end(); return; }
      const bytes = await readFile(file);
      response.setHeader("Content-Type", types[extname(file)] ?? "text/plain");
      response.setHeader("Cache-Control", "no-store");
      response.end(pathname === "/sw.js" ? bytes.toString().replace(/const CACHE = "([^"]+)"/, `const CACHE = "$1-generation-${generation}"`) : bytes);
    } catch { response.writeHead(404); response.end("File not found"); }
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server port.");
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    await page.goto(origin);
    await page.getByRole("textbox").fill("Survives update");
    await page.getByTestId("create-profile").click();
    await expect(page.getByTestId("offline-status")).toContainText("Ready for offline", { timeout: 30_000 });
    await startTrail(page);
    await page.getByRole("button", { name: "Knight", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    generation = 2;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
    await expect(page.getByText("An update is ready.", { exact: false })).toBeVisible({ timeout: 30_000 });
    const cacheNames = await page.evaluate(() => caches.keys());
    expect(cacheNames.some(n => n.endsWith("generation-1"))).toBe(true);
    expect(cacheNames.some(n => n.endsWith("generation-2"))).toBe(true);
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto(origin);
    await expect(reopened.getByRole("button", { name: "Switch profile: Survives update" })).toBeVisible();
    await startTrail(reopened);
    await expect(reopened.getByRole("heading", { name: "Find a square", exact: true })).toBeVisible();
    await expect.poll(() => reopened.evaluate(() => caches.keys())).toEqual([expect.stringMatching(/generation-2$/)]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
