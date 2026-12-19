import { expect, type BrowserContext, type Page } from "@playwright/test";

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

export async function expectOfflineReady(page: Page) {
  const status = page.getByTestId("offline-status");
  await expect(status).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  expect(await status.getAttribute("data-control-at-ready")).toBe("activated");
  // Snapshot control immediately; waiting for controllerchange here would mask an early Ready.
  expect(await page.evaluate(async () => {
    const controller = navigator.serviceWorker.controller;
    return controller?.state === "activated" && controller === (await navigator.serviceWorker.getRegistration())?.active;
  })).toBe(true);
}

export async function openForOfflinePlay(page: Page) {
  await observeOffline(page.context());
  await page.goto("/");
  // A navigation started during install can miss the claim of the outgoing page.
  await expectOfflineReady(page);
}
