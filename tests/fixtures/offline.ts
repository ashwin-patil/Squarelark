import { expect, type Page } from "@playwright/test";

export async function expectOfflineReady(page: Page) {
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  // Snapshot control immediately; waiting for controllerchange here would mask an early Ready.
  expect(await page.evaluate(async () => {
    const controller = navigator.serviceWorker.controller;
    return controller?.state === "activated" && controller === (await navigator.serviceWorker.getRegistration())?.active;
  })).toBe(true);
}
