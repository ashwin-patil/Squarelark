import { expect, test, type Locator } from "@playwright/test";

async function aboveFold(control: Locator, height: number) {
  await expect(control).toBeVisible();
  const bounds = await control.boundingBox();
  expect(bounds, "control has a bounding box").not.toBeNull();
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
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
  await button("Practice journal").press("Enter");
  await expect(title).toBeFocused();
  await button("Grown-ups").press("Enter");
  await expect(title).toBeFocused();
  await button("Adventure").tap();
  await page.getByTestId("continue-journey").press("Enter");
  await button("Back to journey").press("Enter");
  await expect(title).toBeFocused();
  await expect(button("Adventure")).toHaveAttribute("aria-current", "page");
});
