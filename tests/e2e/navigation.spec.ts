import { expect, test, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { journeyStops } from "../../src/journey";
import { createProfile, emptyState, recordEvent } from "../../src/learning";
import { seedProgress } from "../fixtures/progress";

test("#120 AC-01: the README links one responsive Field Guide to the credited profile", async ({ page, baseURL }) => {
  const readme = await readFile("README.md", "utf8");
  const intro = readme.split("<h1")[0];
  await page.route("**/docs/images/hero*.png", route => {
    const file = new URL(route.request().url()).pathname.split("/").pop();
    return route.fulfill({ path: `docs/images/${file}` });
  });
  await page.setContent(`<meta name="viewport" content="width=device-width"><base href="${baseURL}">${intro}`);
  const link = page.getByRole("link", { name: /Your first chess moves, at your pace.*@ashwin-patil/ });
  await expect(link).toHaveAttribute("href", "https://github.com/ashwin-patil");
  const image = page.getByRole("img");
  await expect(image).toHaveCount(1);
  await image.evaluate((img: HTMLImageElement) => img.decode());
  const phone = page.viewportSize()!.width <= 650;
  expect(await image.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname))
    .toBe(phone ? "/docs/images/hero-phone.png" : "/docs/images/hero.png");
  await expect(image).toBeInViewport({ ratio: 1 });
});

async function aboveFold(control: Locator, height: number) {
  await expect(control).toBeVisible();
  const bounds = await control.boundingBox();
  expect(bounds, "control has a bounding box").not.toBeNull();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
  return bounds!.y + bounds!.height;
}

for (const [width, height] of [[320, 568], [390, 844], [1024, 768]]) {
  test(`AC-01: one above-fold Play or Continue action at ${width}×${height}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const create = page.getByTestId("create-profile");
    const parent = page.getByRole("button", { name: "Grown-ups", exact: true });
    const play = page.getByTestId("continue-journey");
    await expect(create).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath("new-explorer.png") });
    const createBounds = await create.boundingBox();
    await page.locator("label.avatar-choice").filter({ hasText: "Fox" }).tap();
    await expect(page.getByRole("radio", { name: "Fox" })).toBeChecked();
    await create.tap();
    await expect(play).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath("returning-explorer.png") });

    expect.soft(createBounds ? createBounds.y + createBounds.height : Infinity, "creator's Play is above the fold").toBeLessThanOrEqual(height);
    await aboveFold(play, height);
    await aboveFold(parent, height);
    await aboveFold(page.getByRole("button", { name: "Journey map", exact: true }), height);
    await expect(page.locator("main button.primary:visible")).toHaveCount(1);
    const nav = page.getByRole("navigation", { name: "Field guide sections" });
    await expect(nav.getByRole("button")).toHaveText(["Adventure", "Practice", "Treasure"]);
    await expect(play).toHaveText("Play");
    await play.tap();
    await expect(page.getByRole("heading", { name: /pawn/i, level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Pawn", exact: true }).tap();
    await page.getByRole("button", { name: "Done for now", exact: true }).tap();
    await page.reload();
    const switcher = page.getByRole("button", { name: "Switch profile: Explorer 1" });
    await expect(switcher).toBeVisible();
    expect(await switcher.getByText("Explorer 1").evaluate(name => name.scrollWidth <= name.clientWidth)).toBe(true);
    await aboveFold(play, height);
    await expect(play).toHaveText("Continue");
    await expect(page.locator(".journey-entry")).toContainText("Pawn parcel path");
    await page.screenshot({ path: testInfo.outputPath("resumed-explorer.png") });
  });
}

test("AC-01: an outing limit and long nickname keep Continue above the fold at 320×568", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const name = "WWWWWWWWWWWWWWWWWWWWWWWW";
  let state = createProfile(emptyState(), name, "fox");
  const profile = state.profiles[0];
  for (const [journeyPosition, stop] of journeyStops.slice(0, profile.settings.sessionLength).entries()) {
    state = recordEvent(state, profile.id, {
      id: `outing-limit-${journeyPosition}`, sessionId: "outing-limit", activityId: stop.id,
      outcome: "completed", assistance: "independent", journeyPosition,
    });
  }
  await page.evaluate(seedProgress, state);
  await page.reload();
  const play = page.getByRole("button", { name: "Continue anyway", exact: true });
  await expect(play).toBeEnabled();
  await expect(page.getByRole("button", { name: `Switch profile: ${name}` })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: testInfo.outputPath("outing-limit.png") });
  const continueBottom = await aboveFold(play, 568);
  await expect(play).toHaveAccessibleDescription(/outing length of 4 stops/);
  const doneBottom = await aboveFold(page.getByRole("button", { name: "Done for now", exact: true }), 568);
  const mapBottom = await aboveFold(page.getByRole("button", { name: "Journey map", exact: true }), 568);
  const notice = page.getByRole("status").filter({ hasText: "outing length of 4 stops" });
  await expect(notice).toBeVisible();
  const cueBottom = await notice.evaluate(element => {
    const cue = "4 stops";
    const start = element.textContent!.indexOf(cue);
    if (start < 0) throw new Error("Missing the outing stop count");
    let remaining = start + cue.length;
    const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    range.selectNodeContents(element);
    while (text.nextNode()) {
      const length = text.currentNode.textContent!.length;
      if (remaining <= length) {
        range.setEnd(text.currentNode, remaining);
        return range.getBoundingClientRect().bottom;
      }
      remaining -= length;
    }
    throw new Error("Could not measure the outing stop count");
  });
  await testInfo.attach("outing control bottom edges (CSS px)", {
    body: JSON.stringify({ continueBottom, doneBottom, mapBottom, cueBottom }), contentType: "application/json",
  });
  expect(cueBottom, "outing limit and stop count are visible before scrolling").toBeLessThanOrEqual(568);
});

test("AC-01: long similar nicknames remain visibly distinct when switching explorers at 320×568", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const prefix = "W".repeat(23);
  const first = `${prefix}A`, second = `${prefix}B`;
  const state = createProfile(createProfile(emptyState(), first, "fox"), second, "fox");
  await page.evaluate(seedProgress, state);
  await page.reload();

  const switcher = (name: string) => page.getByRole("button", { name: `Switch profile: ${name}`, exact: true });
  const entry = page.locator(".journey-entry");
  for (const [current, other] of [[second, first], [first, second]]) {
    await expect(switcher(current)).toBeVisible();
    const name = entry.getByText(current, { exact: true });
    await expect(name).toBeVisible();
    await expect(entry.getByText(other, { exact: true })).toHaveCount(0);
    expect(await name.evaluate(element => {
      const text = document.createRange();
      text.selectNodeContents(element);
      const rects = [...text.getClientRects()];
      return rects.length > 0 && rects.every(rect => rect.left >= 0 && rect.right <= window.innerWidth);
    })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({ path: testInfo.outputPath(`active-explorer-${current.at(-1)}.png`) });
    await switcher(current).tap();
    await page.getByRole("button", { name: other, exact: true }).tap();
  }
  await expect(switcher(second)).toBeVisible();
});

test("AC-02: grouped destinations work with keyboard, touch and in-app Back", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const title = page.locator("#page-title");
  await page.goto("/");
  await page.getByTestId("create-profile").press("Enter");
  await expect(title).toBeFocused();
  await button("Practice").press("Enter");
  await expect(title).toBeFocused();
  for (const destination of ["Explore worlds", "Vision practice", "Read the Move", "Daily adventure"]) {
    await button(destination).tap();
    await expect(title).toBeFocused();
    await expect(button("Practice")).toHaveAttribute("aria-current", "page");
    await button("Practice").press("Enter");
    await expect(title).toHaveText("Practice");
  }
  await button("Vision practice").tap();
  await button("Back to Adventure").press("Enter");
  await expect(title).toHaveText("Your next stop");
  await expect(title).toBeFocused();
  await button("Treasure").tap();
  await expect(title).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Practice journal")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(title).toHaveText("Practice journal");
  await expect(title).toBeFocused();
  await button("Grown-ups").press("Enter");
  await expect(title).toBeFocused();
  await button("Adventure").tap();
  await page.getByTestId("continue-journey").press("Enter");
  await button("Back to journey").press("Enter");
  await expect(title).toBeFocused();
  await expect(button("Adventure")).toHaveAttribute("aria-current", "page");
});
