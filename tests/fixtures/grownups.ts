import { randomInt } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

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

export async function enterSecret(page: Page, label: string, value: string) {
  const field = page.getByLabel(label, { exact: true });
  await expect(field).toHaveAttribute("type", "password");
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

export async function confirmSaved(page: Page) {
  const finish = button(page, "Finish and open settings");
  await expect(finish).toBeDisabled();
  await page.getByLabel("I saved the recovery code separately").check();
  await finish.click();
  await expect(button(page, "Lock settings")).toBeVisible();
}

export async function grownups(page: Page) {
  await button(page, "Grown-ups").click();
  const pin = pins.get(page.context());
  if (pin) {
    await enterSecret(page, "Caregiver PIN", pin);
    await button(page, "Open grown-up settings").click();
    await expect(button(page, "Lock settings")).toBeVisible();
  } else {
    const first = syntheticPin();
    await newPin(page, first);
    await confirmSaved(page);
    pins.set(page.context(), first);
  }
}
