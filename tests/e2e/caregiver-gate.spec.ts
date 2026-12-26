import { expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { gateKey } from "../../src/caregiverGate";
import { createProfile, starsFor } from "../../src/learning";
import {
  confirmSaved, enterSecret, expectGateVisible, expectSaveRequired, gateTest as test, grownups, newPin, syntheticPin,
} from "../fixtures/grownups";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, start } from "../fixtures/recall";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const enter = (page: Page) => button(page, "Grown-ups").click();
const gateAlert = (page: Page, hasText: string) => page.locator("form.gate").getByRole("alert").filter({ hasText });
const code = (page: Page) => page.locator(".recovery-code");
const card = (page: Page) => page.getByRole("link", { name: "Download blank recovery card" });
const different = (pin: string) => `${(Number(pin[0]) + 1) % 10}${pin.slice(1)}`;

async function unlock(page: Page, pin: string) {
  await enterSecret(page, "Caregiver PIN", pin);
  await page.keyboard.press("Enter");
}

async function locked(page: Page) {
  await expectGateVisible(page.getByLabel("Caregiver PIN", { exact: true }));
  await expect(page.getByRole("region", { name: "Listen voice" })).toHaveCount(0);
  await expect(button(page, "Download backup")).toHaveCount(0);
  await expect(button(page, "Delete explorer")).toHaveCount(0);
  await expect.poll(() => code(page).count()).toBe(0);
}

test("AC-01: setup before play requires confirmation; leaving, cancel, reload and background relock", async ({ page }) => {
  const pin = syntheticPin();
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await expect(button(page, "Forgot PIN?")).toHaveCount(0);
  await expect(card(page)).toHaveCount(0);
  await enter(page);
  await newPin(page, pin, different(pin));
  await expectGateVisible(gateAlert(page, "do not match"));
  await newPin(page, pin);
  await expectSaveRequired(page);
  await expect.poll(() => button(page, "Download backup").count()).toBe(0);
  await button(page, "Cancel").click();
  expect(await page.evaluate(key => localStorage.getItem(key) === null, gateKey)).toBe(true);
  await enter(page);
  await newPin(page, pin);
  await confirmSaved(page);
  await expect.poll(() => code(page).count()).toBe(0);
  await button(page, "Choose or create explorer").click();
  await page.getByTestId("create-profile").click();
  await expect(page.getByTestId("continue-journey")).toBeEnabled();
  await enter(page);
  await locked(page);
  await unlock(page, pin.slice(1));
  await expectGateVisible(gateAlert(page, "six PIN digits"));
  await unlock(page, different(pin));
  await expectGateVisible(gateAlert(page, "did not match"));
  await locked(page);
  await unlock(page, pin);
  await button(page, "Reset learning progress").click();
  await expect(button(page, "Confirm reset")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await locked(page);
  await unlock(page, pin);
  await expectGateVisible(button(page, "Lock settings"));
  await expect(button(page, "Confirm reset")).toHaveCount(0);
  await button(page, "Change PIN").click();
  await button(page, "Cancel").click();
  await locked(page);
  await unlock(page, pin);
  await button(page, "Adventure").click();
  await enter(page);
  await locked(page);
  await unlock(page, pin);
  await expectGateVisible(button(page, "Lock settings"));
  await page.reload();
  await enter(page);
  await locked(page);
});

test("AC-01/03: canceling recovery keeps the first PIN field focus through paint", async ({ page }) => {
  await page.goto("/");
  await grownups(page);
  await button(page, "Lock settings").click();
  await button(page, "Forgot PIN?").click();
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const field = document.querySelector<HTMLInputElement>("#current-pin");
      if (!field) return;
      observer.disconnect();
      field.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await button(page, "Cancel").click();
  expect(await page.evaluate(() => new Promise<boolean>(resolve => {
    requestAnimationFrame(() => resolve(document.activeElement?.id === "current-pin"));
  }))).toBe(true);
  await page.keyboard.press("Enter");
  await expectGateVisible(gateAlert(page, "six PIN digits"));
});

test("AC-01/02: unlock does not steal the first nickname edit in another tab", async ({ page, context }) => {
  await page.goto("/");
  await page.getByTestId("create-profile").click();
  await expect(page.getByTestId("continue-journey")).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/");
  await other.evaluate(() => {
    const observer = new MutationObserver(() => {
      const field = document.querySelector<HTMLInputElement>("#edit-name");
      if (!field) return;
      observer.disconnect();
      field.focus();
      field.select();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await grownups(other);
  await other.keyboard.insertText("Fern");
  await expect(other.getByLabel("Nickname", { exact: true })).toHaveValue("Fern");
  await button(other, "Save explorer details").click();
  await expect(other.getByRole("heading", { name: "Settings for Fern" })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].name).toBe("Fern");
});

test("AC-01/03: the blank card downloads offline and fits all eight groups in print", { tag: "@offline" }, async ({ page, context }, info) => {
  await openForOfflinePlay(page);
  await context.setOffline(true);
  await enter(page);
  await expect(card(page)).toHaveAttribute("href", "/recovery-card.svg");
  const downloading = page.waitForEvent("download");
  await card(page).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("recovery-card.svg");
  const file = info.outputPath("blank.svg");
  await download.saveAs(file);
  expect((await readFile(file)).equals(await readFile("public/recovery-card.svg"))).toBe(true);
  await page.emulateMedia({ media: "print" });
  await page.goto(pathToFileURL(file).href);
  const groups = page.locator('use[href="#group"]');
  await expect(groups).toHaveCount(8);
  expect(await page.locator("text, use").evaluateAll(items => {
    const card = document.documentElement.getBoundingClientRect();
    return items.every(item => {
      const box = item.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.left >= card.left && box.right <= card.right &&
        box.top >= card.top && box.bottom <= card.bottom;
    });
  })).toBe(true);
});

test("AC-01/02/03: offline change and one-time recovery preserve both explorers and earned Stars", { tag: "@offline" }, async ({ page, context }) => {
  const first = syntheticPin(), second = different(first), third = different(second);
  const state = createProfile(play(explorer(), "piece-01"), "Fern", "frog");
  expect(starsFor(state.profiles[0], start).lifetime).toBeGreaterThan(0);
  await openForOfflinePlay(page);
  await page.evaluate(seedProgress, state);
  await page.reload();
  await expectOfflineReady(page);
  await context.setOffline(true);
  await enter(page);
  await newPin(page, first);
  await expectGateVisible(page.getByText(/Copy all eight groups by hand/));
  await expect.poll(() => card(page).count()).toBe(0);
  await confirmSaved(page);
  await button(page, "Change PIN").click();
  await expect(card(page)).toHaveAttribute("href", "/recovery-card.svg");
  await enterSecret(page, "Current PIN", first);
  await newPin(page, second);
  const recovery = await code(page).innerText();
  await confirmSaved(page);
  await button(page, "Switch profile: Fern").click();
  await button(page, "Scout").click();
  await enter(page);
  await locked(page);
  await unlock(page, first);
  await expectGateVisible(gateAlert(page, "did not match"));
  await unlock(page, second);
  await button(page, "Lock settings").click();
  await button(page, "Forgot PIN?").click();
  await expect(card(page)).toHaveAttribute("href", "/recovery-card.svg");
  await expect(page.getByText(/there is no in-app reset/)).toBeVisible();
  await enterSecret(page, "One-time recovery code", recovery);
  await newPin(page, third);
  await expectGateVisible(page.getByText(/Destroy the old card only after you finish/));
  const replacement = await code(page).innerText();
  expect(replacement !== recovery).toBe(true);
  await confirmSaved(page);
  await page.reload();
  await enter(page);
  await button(page, "Forgot PIN?").click();
  await enterSecret(page, "One-time recovery code", recovery);
  await newPin(page, first);
  await expectGateVisible(gateAlert(page, "did not match"));
  await expect.poll(() => code(page).count()).toBe(0);
  await button(page, "Cancel").click();
  await unlock(page, third);
  await expectGateVisible(button(page, "Download backup"));
  expect((await page.evaluate(readProgress)).profiles).toEqual(state.profiles);
});

test("AC-02: another tab completing setup invalidates a draft and changing the PIN revokes open settings", async ({ page, context }) => {
  const first = syntheticPin(), next = different(first);
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  await enter(page);
  await newPin(page, first);
  await expectGateVisible(code(page));
  await enter(other);
  await newPin(other, next);
  await confirmSaved(other);
  await locked(page);
  await unlock(page, next);
  await expectGateVisible(button(page, "Download backup"));
  await button(other, "Change PIN").click();
  await enterSecret(other, "Current PIN", next);
  await newPin(other, first);
  await confirmSaved(other);
  await locked(page);
});

for (const missing of ["crypto", "read", "write"] as const) {
  test(`AC-02: failed ${missing} leaves settings closed without blocking play`, async ({ page }) => {
    await page.addInitScript(mode => {
      if (mode === "crypto") Object.defineProperty(crypto, "subtle", { value: undefined });
      else Object.defineProperty(Storage.prototype, mode === "read" ? "getItem" : "setItem", {
        value() { throw new DOMException("Storage denied", "SecurityError"); },
      });
    }, missing);
    await page.goto("/");
    await enter(page);
    if (missing === "write") {
      await newPin(page, syntheticPin());
      await page.getByLabel("I saved the recovery code separately").check();
      await button(page, "Finish and open settings").click();
    }
    await expectGateVisible(gateAlert(page, "settings are locked"));
    await expect.poll(() => button(page, "Download backup").count()).toBe(0);
    await button(page, "Cancel").click();
    await page.getByTestId("create-profile").click();
    await expect(page.getByTestId("continue-journey")).toBeEnabled();
  });
}
