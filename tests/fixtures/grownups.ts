import { randomInt } from "node:crypto";
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

// These cases display a single-use code. Keep form contents out of failure traces and page snapshots.
export const gateTest = test.extend<object, { privateForms: void }>({
  trace: "off",
  privateForms: [async ({}, run) => {
    const previous = process.env.PLAYWRIGHT_NO_COPY_PROMPT;
    process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";
    try { await run(); }
    finally {
      if (previous === undefined) delete process.env.PLAYWRIGHT_NO_COPY_PROMPT;
      else process.env.PLAYWRIGHT_NO_COPY_PROMPT = previous;
    }
  }, { auto: true, scope: "worker" }],
});

const pins = new WeakMap<BrowserContext, string>();
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const syntheticPin = () => String(randomInt(1_000_000)).padStart(6, "0");

// Locator matchers can attach ARIA context independently of PLAYWRIGHT_NO_COPY_PROMPT.
// While credentials may be on screen, poll only non-sensitive state.
export async function expectGateVisible(locator: Locator) {
  await expect.poll(() => locator.isVisible(), { message: `Expected visible ${locator}` }).toBe(true);
}

export async function enterSecret(page: Page, label: string, value: string) {
  const field = page.getByLabel(label, { exact: true });
  await expect.poll(() => field.getAttribute("type")).toBe("password");
  // Playwright includes the value in both fill and keyboard.insertText step titles.
  await field.focus();
  await field.evaluate((input: HTMLInputElement, secret) => {
    input.value = secret;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

export async function newPin(page: Page, pin: string, confirmation = pin) {
  await enterSecret(page, "New PIN (six digits)", pin);
  await enterSecret(page, "Confirm new PIN", confirmation);
  await button(page, "Continue").click();
}

export async function expectSaveRequired(page: Page) {
  const finish = button(page, "Finish and open settings");
  await expectGateVisible(finish);
  await expect.poll(() => finish.isDisabled()).toBe(true);
}

export async function confirmSaved(page: Page) {
  await expectSaveRequired(page);
  await page.getByLabel("I saved the recovery code separately").check();
  await button(page, "Finish and open settings").click();
  await expectGateVisible(button(page, "Lock settings"));
}

export async function grownups(page: Page) {
  await button(page, "Grown-ups").click();
  const pin = pins.get(page.context());
  if (pin) {
    await enterSecret(page, "Caregiver PIN", pin);
    await button(page, "Open grown-up settings").click();
    await expectGateVisible(button(page, "Lock settings"));
  } else {
    const first = syntheticPin();
    await newPin(page, first);
    await confirmSaved(page);
    pins.set(page.context(), first);
  }
}
