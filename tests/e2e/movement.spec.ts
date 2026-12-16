import { expect, test, type Page } from "@playwright/test";
import { openJournal, openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
async function create(page: Page, name = "Ribbon scout") {
  await page.goto("/");
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await expect(heading(page, "Your next stop")).toBeVisible();
}
async function parade(page: Page, piece = "Knight") {
  await openPractice(page, "Explore worlds");
  const world = piece === "Pawn" ? /Chess Playground/ : piece === "Knight" ? /Jumping Island/ :
    piece === "Rook" || piece === "Bishop" ? /Straight & Diagonal Kingdom/ : /Royal Village/;
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: world }).click();
}
async function open(page: Page, title: string) {
  await page.locator(".mission-link").filter({ has: page.getByText(title, { exact: true }) }).click();
  await expect(heading(page, title)).toBeVisible();
}
async function tapPath(page: Page, path: string[]) {
  for (const s of path) await square(page, s).tap();
}
async function center(page: Page, s: string) {
  const box = await square(page, s).boundingBox();
  if (!box) throw new Error(`Missing square ${s}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function drag(page: Page, corners: string[]) {
  const start = await center(page, corners[0]);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const s of corners.slice(1)) {
    const point = await center(page, s);
    await page.mouse.move(point.x, point.y);
  }
  await page.mouse.up();
}
const lessons = [
  { piece: "Pawn", arrows: 1, paths: [["d2", "d3", "d4"], ["c4", "c5"], ["f3", "f4"], ["b7", "b8"]] },
  { piece: "Rook", arrows: 4, paths: [["d4", "d5", "d6", "d7"], ["f6", "e6", "d6", "c6", "b6"], ["c7", "g3"], ["g7", "g6", "g5", "g4", "g3", "g2"]] },
  { piece: "Knight", arrows: 8, paths: [["d4", "e4", "f4", "f5"], ["e5", "d5", "c5", "c4"], ["b5", "f3"], ["b2", "b3", "b4", "c4"]] },
  { piece: "Bishop", arrows: 4, paths: [["d4", "e5", "f6", "g7"], ["f6", "e5", "d4", "c3", "b2"], ["b6", "g1"], ["b6", "c5", "d4", "e3", "f2"]] },
  { piece: "Queen", arrows: 8, paths: [["d4", "e5", "f6", "g7", "h8"], ["g2", "f2", "e2", "d2", "c2", "b2"], ["e8", "b7"], ["c7", "c6", "c5", "c4", "c3", "c2"]] },
  { piece: "King", arrows: 8, paths: [["d4", "e5"], ["f5", "e5"], ["c4", "b2"], ["g2", "g1"]] },
];
for (const lesson of lessons) {
  test(`${lesson.piece} teaches arrows then four saved, varied movement games`, async ({ page }) => {
    test.setTimeout(60_000);
    await create(page);
    await parade(page, lesson.piece);
    await button(page, `Start ${lesson.piece}`).click();
    await button(page, lesson.piece).tap();
    await button(page, "Continue").click();
    for (const [index, path] of lesson.paths.entries()) {
      if (index === 1) {
        await page.reload();
        await parade(page, lesson.piece);
      }
      await button(page, `Continue ${lesson.piece}`).click();
      await expect(page.getByTestId("pattern-arrow")).toHaveCount(index === 0 ? lesson.arrows : 0);
      if (lesson.piece === "King") await expect(page.getByText("Empty-board pattern only. King safety comes later.")).toBeVisible();
      if (index === 2) {
        await square(page, "h8").tap();
        await expect(page.getByText("Choose the starred squares you can reach in one move.")).toBeVisible();
        await tapPath(page, path.slice(0, 1));
        await button(page, "Check selection").click();
        await expect(page.getByText(/Have another look/)).toBeVisible();
        await tapPath(page, path.slice(1));
      } else await tapPath(page, path);
      await button(page, index === 2 ? "Check selection" : "Check path").click();
      await expect(heading(page, "Nicely explored!")).toBeVisible();
      await button(page, "Continue").click();
    }
    const topic = page.locator(".piece-topic").filter({ has: heading(page, lesson.piece) });
    await expect(topic).toContainText("4 of 4 movement games explored");
    await expect(topic.locator(".mission-link")).toHaveCount(5);
    await expect(topic.locator(".mission-link").filter({ hasText: "Revisit" })).toHaveCount(5);
    await openJournal(page);
    await expect(page.locator(".history-list").getByText(`Skills: ${lesson.piece} movement`, { exact: true }).first()).toBeVisible();
  });
}

test("knight drawings validate the L, cancel safely, accept keyboard input and retain revealed help across reload", async ({ page }) => {
  test.setTimeout(60_000);
  await create(page);
  await parade(page);
  await open(page, "Knight's westward picnic");
  await tapPath(page, ["e5", "c4"]);
  await button(page, "Check path").click();
  await expect(page.getByText(/That ribbon does not fit/)).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);
  await button(page, "Clear path").click();
  await square(page, "e5").focus();
  await page.keyboard.press("Enter");
  for (const key of ["ArrowDown", "ArrowLeft", "ArrowLeft"]) {
    await page.keyboard.press(key);
    await page.keyboard.press("Enter");
  }
  await button(page, "Check path").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Continue").click();
  await open(page, "Knight's tall ribbon");
  await button(page, "Get a hint").click();
  await button(page, "Show me").click();
  await button(page, "Restart board").click();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await page.reload();
  await parade(page);
  await open(page, "Knight's tall ribbon");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await square(page, "b2").scrollIntoViewIfNeeded();
  const start = await center(page, "b2");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.getByRole("group", { name: "Chessboard", exact: true }).dispatchEvent("pointercancel", { pointerId: 1 });
  await page.mouse.up();
  await expect(page.getByText(/Drawing cancelled/)).toBeVisible();
  await expect(button(page, "Check path")).toBeDisabled();
  const origin = await center(page, "b2");
  const edge = await page.getByRole("group", { name: "Chessboard", exact: true }).boundingBox();
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(edge!.x - 3, origin.y);
  await page.mouse.up();
  await expect(page.getByText(/Drawing cancelled/)).toBeVisible();
  await expect(button(page, "Check path")).toBeDisabled();
  const beforeCheck = (await page.evaluate(readProgress)).profiles[0];
  expect(beforeCheck.history.map(e => [e.activityId, e.diagnostic])).toEqual([
    ["move-knight-02", "bad-trace"], ["move-knight-02", "solved"],
  ]);
  expect(beforeCheck.pendingHelp).toEqual({ "move-knight-04": "demonstrated" });
  await drag(page, ["b2", "b4", "b3", "b4", "c4"]);
  await expect(page.getByText("Ribbon: b2 → b3 → b4 → c4", { exact: true })).toBeVisible();
  await button(page, "Check path").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Continue").click();
  await openJournal(page);
  await expect(page.locator(".history-list li").filter({ hasText: "Completed" }).filter({ hasText: "Knight's tall ribbon" })).toContainText("With a demonstration");
  await button(page, "Switch profile: Ribbon scout").click();
  await page.getByRole("textbox").fill("Other scout");
  await page.getByTestId("create-profile").click();
  await parade(page);
  await open(page, "Knight's tall ribbon");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await expect(button(page, "Get a hint")).toBeVisible();
});

for (const [width, height] of [[768, 1024], [1024, 768], [820, 1180], [1180, 820]]) {
  test(`movement arrows and trace controls fit ${width}x${height}`, async ({ page, browserName }, testInfo) => {
    await page.setViewportSize({ width, height });
    await create(page);
    await parade(page);
    await open(page, "Knight ribbon trail");
    const board = page.getByRole("group", { name: "Chessboard", exact: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const control of [board, button(page, "Check path"), button(page, "Clear path"), button(page, "Listen")]) {
      const bounds = await control.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
    }
    expect((await square(page, "d4").boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await expect(page.getByTestId("pattern-arrow")).toHaveCount(8);
    const path = testInfo.outputPath(`movement-${width}x${height}.png`);
    await page.screenshot({ path, animations: "disabled" });
    await testInfo.attach("movement arrows", { path, contentType: "image/png" });
    if (browserName === "chromium") {
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...await center(page, "d4"), id: 1 }] });
      for (const s of ["f4", "f5"]) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...await center(page, s), id: 1 }] });
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await touch.detach();
    } else await drag(page, ["d4", "f4", "f5"]);
    await expect(page.getByTestId("drawn-path")).toBeVisible();
    await button(page, "Check path").tap();
    await expect(heading(page, "Nicely explored!")).toBeVisible();
  });
}
