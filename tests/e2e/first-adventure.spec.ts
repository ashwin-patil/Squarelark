import { expect, test } from "@playwright/test";

test("learns the foundations, earns one keepsake, and isolates resumed progress", async ({ page, baseURL }, testInfo) => {
  const outsideRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) outsideRequests.push(request.url());
  });

  const heading = (name: string) => page.getByRole("heading", { name, exact: true });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const trail = () => page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
  const start = async () => { await trail(); await page.getByTestId("continue-knight-trail").click(); };
  const square = (name: string) => page.getByTestId(`square-${name}`);
  const noHorizontalOverflow = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  };

  await page.goto("/");
  await page.getByRole("textbox").fill("Scout");
  await page.getByTestId("create-profile").click();
  await expect(heading("Your next stop")).toBeVisible();
  await noHorizontalOverflow();
  await page.screenshot({ path: testInfo.outputPath("today.png"), fullPage: true });

  await start();
  await expect(heading("Meet the knight")).toBeVisible();
  await button("Knight").click();
  await button("Continue").click();
  await expect(heading("Find a square")).toBeVisible();
  await expect(page.getByRole("group", { name: "Chessboard" }).getByRole("button")).toHaveCount(64);
  await square("c4").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square("d4")).toBeFocused();
  await page.keyboard.press("Enter");
  await button("Continue").click();

  await expect(heading("The hungry knight")).toBeVisible();
  await noHorizontalOverflow();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await noHorizontalOverflow();
  await expect(square("h1")).toBeVisible();
  await page.setViewportSize(viewport);
  await expect(square("e6")).not.toHaveAccessibleName(/goal/i);
  await square("d4").tap();
  await square("f4").tap();
  await expect(button("Continue")).toHaveCount(0);
  await button("Get a hint").click();
  await button("Show me").click();
  await expect(square("e6")).toHaveAccessibleName(/goal/i);
  await page.screenshot({ path: testInfo.outputPath("knight-demonstration.png"), fullPage: true });
  await square("e6").tap();
  await expect(heading("Your first knight trophy!")).toBeVisible();
  await button("Back to Adventure").click();
  await trail();
  await expect(heading("Your first knight trophy")).toBeVisible();

  await button("Replay The hungry knight").click();
  await square("d4").tap();
  await square("e6").tap();
  await expect(heading("Nicely explored!")).toBeVisible();
  await expect(heading("Your first knight trophy!")).toHaveCount(0);
  await button("Back to Adventure").click();
  await trail();
  await page.locator("summary").filter({ hasText: "Parent summary" }).click();
  await expect(page.locator(".summary li").filter({ hasText: "The hungry knight" }).getByText("With a demonstration", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("progress.png"), fullPage: true });

  await button("Switch profile: Scout").click();
  await page.getByTestId("create-profile").click();
  await trail();
  await expect(heading("Meet the knight")).toBeVisible();
  await expect(heading("A little castle awaits")).toBeVisible();
  await page.reload();
  await button("Switch profile: Explorer 2").click();
  await button("Scout").click();
  await trail();
  await expect(heading("A sideways snack")).toBeVisible();
  await expect(heading("Your first knight trophy")).toBeVisible();
  await page.reload();
  await expect(button("Switch profile: Scout")).toBeVisible();
  await start();
  await expect(heading("A sideways snack")).toBeVisible();
  expect(outsideRequests).toEqual([]);
});
