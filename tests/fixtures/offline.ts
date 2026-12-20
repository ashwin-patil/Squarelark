import { expect, type BrowserContext, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

export async function observeOffline(context: BrowserContext) {
  await context.addInitScript(() => {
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
}

export async function expectOfflineReady(
  page: Page, { timeout = 30_000, generation }: { timeout?: number; generation?: number } = {},
) {
  const status = page.getByTestId("offline-status");
  await expect(status).toHaveText("Ready for offline play on this device.", { timeout });
  expect(await status.getAttribute("data-control-at-ready")).toBe("activated");
  // Snapshot control immediately; waiting for controllerchange here would mask an early Ready.
  expect(await page.evaluate(async () => {
    const controller = navigator.serviceWorker.controller;
    return controller?.state === "activated" && controller === (await navigator.serviceWorker.getRegistration())?.active;
  })).toBe(true);
  const cache = await page.evaluate(() => new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = event => {
      channel.port1.close();
      resolve(event.data);
    };
    navigator.serviceWorker.controller!.postMessage("CACHE_STATUS", [channel.port2]);
  }));
  const build = (await readFile("out/sw.js", "utf8")).match(/const CACHE = "([^"]+)"/)?.[1];
  expect(build).toBeTruthy();
  expect(cache).toEqual({ ready: true, version: generation === undefined ? build : `${build}-generation-${generation}` });
}

export async function openForOfflinePlay(page: Page) {
  await observeOffline(page.context());
  await page.goto("/");
  // A navigation started during install can miss the claim of the outgoing page.
  await expectOfflineReady(page);
}
