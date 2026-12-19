import { expect, test, type Page } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { expectOfflineReady } from "../fixtures/offline";
import { readProgress } from "../fixtures/progress";

async function startTrail(page: Page) {
  await page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
  await page.getByTestId("continue-knight-trail").click();
}

test("production cache reloads and completes a saved explorer's mission offline", async ({ page, context }) => {
  await page.addInitScript(() => {
    const service = navigator.serviceWorker;
    const trace = (label: string) => console.info(`Offline ${label}: controller=${service.controller?.state ?? "none"}`);
    service.addEventListener("controllerchange", () => trace("controllerchange"));
    void service.ready.then(registration => trace(`registration active=${registration.active?.state}`));
    const observer = new MutationObserver(() => {
      const status = document.querySelector('[data-testid="offline-status"]');
      if (!status?.textContent?.startsWith("Ready for offline play")) return;
      observer.disconnect();
      trace("first Ready");
      status.setAttribute("data-control-at-ready", service.controller?.state ?? "none");
    });
    observer.observe(document, { childList: true, characterData: true, subtree: true });
  });
  await page.goto("/");
  await page.getByRole("textbox").fill("Offline explorer");
  await page.getByTestId("create-profile").click();
  await expectOfflineReady(page);
  await expect(page.getByTestId("offline-status")).toHaveAttribute("data-control-at-ready", "activated");
  await context.setOffline(true);
  await page.reload();
  await expectOfflineReady(page);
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

async function expectGeneration(page: Page, generation: number) {
  await expectOfflineReady(page);
  const status = await page.evaluate(() => new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = event => {
      channel.port1.close();
      resolve(event.data);
    };
    navigator.serviceWorker.controller!.postMessage("CACHE_STATUS", [channel.port2]);
  }));
  expect(status).toEqual({ ready: true, version: expect.stringMatching(new RegExp(`-generation-${generation}$`)) });
}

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
    await expectGeneration(page, 1);
    await page.evaluate(async () => { await caches.open("other-app"); });
    await startTrail(page);
    await page.getByRole("button", { name: "Knight", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    const saved = await page.evaluate(readProgress);
    generation = 2;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
    await expect(page.getByText("An update is ready.", { exact: false })).toBeVisible({ timeout: 30_000 });
    const cacheNames = await page.evaluate(() => caches.keys());
    expect(cacheNames.some(n => n.endsWith("generation-1"))).toBe(true);
    expect(cacheNames.some(n => n.endsWith("generation-2"))).toBe(true);
    await expectGeneration(page, 1);
    await context.setOffline(true);
    const second = await context.newPage();
    await second.goto(origin);
    await page.close();
    await expectGeneration(second, 1);
    await expect(second.getByText("An update is ready.", { exact: false })).toBeVisible();
    await startTrail(second);
    await expect(second.getByRole("heading", { name: "Find a square", exact: true })).toBeVisible();
    await second.close();
    const reopened = await context.newPage();
    await reopened.goto(origin);
    await expectGeneration(reopened, 2);
    await expect(reopened.getByRole("button", { name: "Switch profile: Survives update" })).toBeVisible();
    await startTrail(reopened);
    await expect(reopened.getByRole("heading", { name: "Find a square", exact: true })).toBeVisible();
    expect(await reopened.evaluate(readProgress)).toEqual(saved);
    await expect.poll(() => reopened.evaluate(async () => (await caches.keys()).sort())).toEqual(["other-app", expect.stringMatching(/generation-2$/)]);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
