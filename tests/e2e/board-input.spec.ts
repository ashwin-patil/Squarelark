import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { notationExamples, notationMove } from "../../src/notation";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);

async function createExplorer(page: Page, name = "Meadow scout") {
  await page.goto("/");
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await expect(heading(page, "Your next stop")).toBeVisible();
}

async function openWorld(page: Page, worldName: string) {
  await openPractice(page, "Explore worlds");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(worldName) }).click();
}

async function openMissionCard(page: Page, title: string) {
  await page.locator(".mission-link").filter({ has: page.getByText(title, { exact: true }) }).click();
  await expect(heading(page, title)).toBeVisible();
}

async function center(page: Page, name: string) {
  const box = await square(page, name).boundingBox();
  if (!box) throw new Error(`Missing square ${name}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragPiece(page: Page, from: string, to: string) {
  const start = await center(page, from);
  const end = await center(page, to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();
}

async function tracePath(page: Page, squares: string[]) {
  const start = await center(page, squares[0]);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const s of squares.slice(1)) {
    const pt = await center(page, s);
    await page.mouse.move(pt.x, pt.y, { steps: 4 });
  }
  await page.mouse.up();
}

test("UI-01: Today shows one next-stop heading and View journey map opens the journey map", async ({ page }) => {
  await createExplorer(page, "Trail walker");
  await expect(heading(page, "Meet the pawn")).toHaveCount(1);
  await button(page, "Journey map").click();
  await expect(heading(page, "Your learning journey")).toBeVisible();
  await expect(page.locator(".journey-map-stops")).toBeVisible();
});

for (const [label, width, height, minSquare] of [
  ["phone", 360, 800, 38],
  ["ipad", 1024, 768, 44],
] as const) {
  test(`UI-02: Knight ribbon trail and The hungry knight fit ${label} ${width}x${height} at scroll 0`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await createExplorer(page, `Fit ${label}`);

    await openWorld(page, "Jumping Island");
    await openMissionCard(page, "Knight ribbon trail");
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const board = page.getByRole("group", { name: "Chessboard", exact: true });
    for (const control of [board, button(page, "Check path"), button(page, "Clear path"), button(page, "Listen")]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
    }
    const cellBox = (await square(page, "d4").boundingBox())!;
    expect(cellBox.width).toBeGreaterThanOrEqual(minSquare);
    expect(Math.abs(cellBox.width - cellBox.height)).toBeLessThanOrEqual(1.5);

    await button(page, "Back to worlds").click();
    await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Jumping Island/ }).click();
    await openMissionCard(page, "The hungry knight");
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const control of [board, button(page, "Get a hint"), button(page, "Restart board"), button(page, "Listen")]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
    }
  });
}

test("UI-03: Tracing replays gold guide on tap and shows visual error cues across piece rules", async ({ page }, info) => {
  await createExplorer(page, "Ribbon artist");
  await openWorld(page, "Jumping Island");

  // Knight: tap an arrow target to replay, then trace an invalid straight path, then valid L.
  await openMissionCard(page, "Knight ribbon trail");
  await square(page, "f5").tap();
  await expect(page.getByTestId("replay-guide")).toBeVisible();
  await expect(page.locator("[data-answer]")).toHaveCount(0);

  await tracePath(page, ["d4", "e4", "f4"]);
  await button(page, "Check path").click();
  await expect(page.getByTestId("invalid-trace-visual")).toHaveCount(1);
  await expect(page.getByTestId("error-marker")).toBeVisible();
  await expect(square(page, "f4").locator('[data-answer="wrong"]')).toBeVisible();
  await expect(page.locator(".error-node")).toHaveCount(3);
  await expect(page.locator(".error-path")).toHaveAttribute("d", "M350 450 L450 450 L536 450");
  await info.attach("incomplete-knight-route", { body: await page.locator(".board-wrap").screenshot(), contentType: "image/png" });
  await expect(page.getByTestId("board-error-cue")).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);

  await tracePath(page, ["d4", "f4", "f5"]);
  await expect(page.getByTestId("invalid-trace-visual")).toHaveCount(0);
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await button(page, "Check path").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await expect(square(page, "f5").locator('[data-answer="correct"]')).toHaveCSS("pointer-events", "none");
  await expect(square(page, "f5").locator(".trace-step")).toHaveCount(0);
  await expect(page.locator(".moving-piece")).toHaveCount(0);
  await info.attach("completed-knight-route", { body: await page.locator(".board-wrap").screenshot(), contentType: "image/png" });

  // Rook: diagonal trace shows visual mistake feedback.
  await button(page, "Back to worlds").click();
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).click();
  await openMissionCard(page, "Rook lantern line");
  await tracePath(page, ["d4", "e5"]);
  await button(page, "Check path").click();
  await expect(page.getByTestId("invalid-trace-visual")).toHaveCount(1);
  await expect(page.getByTestId("error-marker")).toBeVisible();
  await expect(page.getByTestId("board-error-cue")).toContainText(/straight row or column/i);

  // Bishop: straight trace shows visual mistake feedback.
  await button(page, "Back to worlds").click();
  await openMissionCard(page, "Bishop crystal trail");
  await tracePath(page, ["d4", "d5"]);
  await button(page, "Check path").click();
  await expect(page.getByTestId("invalid-trace-visual")).toHaveCount(1);
  await expect(page.getByTestId("error-marker")).toBeVisible();
  await expect(page.getByTestId("board-error-cue")).toContainText(/diagonal/i);
});

test("UI-04..07: Drag-and-drop moves, illegal visual return, help nudge, pawn reply, promotion drag, and reduced motion", async ({ page }) => {
  test.setTimeout(90_000);
  await createExplorer(page, "Drag scout");

  // 1. The hungry knight: illegal drag shows visual cue; 3 misses nudge help; legal drag captures.
  await openWorld(page, "Jumping Island");
  await openMissionCard(page, "The hungry knight");
  for (let miss = 0; miss < 3; miss++) {
    await dragPiece(page, "d4", "f4");
    await expect(page.getByTestId("illegal-move-visual")).toHaveCount(1);
    await expect(page.locator("[data-answer], .error-path")).toHaveCount(0);
    await expect(page.getByTestId("error-marker")).toBeVisible();
    await expect(page.getByTestId("board-error-cue")).toContainText(/in an L/i);
    await expect(square(page, "d4")).toHaveAccessibleName(/white knight/);
  }
  await expect(button(page, "Get a hint")).toHaveClass(/help-nudge/);

  await dragPiece(page, "d4", "e6");
  await expect(page.getByTestId("illegal-move-visual")).toHaveCount(0);
  await expect(button(page, "Continue")).toBeVisible();

  // 2. Dragging a white pawn triggers Black's sequential reply and lets White win.
  await button(page, "Back to worlds").click();
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Chess Playground/ }).click();
  await page.getByRole("button", { name: /^First to the far bank / }).click();
  await dragPiece(page, "a6", "a7");
  await expect(square(page, "a7")).toHaveAccessibleName(/white pawn/);
  await expect(square(page, "h4")).toHaveAccessibleName(/black pawn/);
  await dragPiece(page, "a7", "a8");
  await expect(button(page, "Continue")).toBeVisible();

  // 3. Read the Move: dragging a promotion pawn opens the promotion chooser and completes under reduced motion.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "Back to worlds").click();
  await openPractice(page, "Read the Move");
  await page.getByLabel("Learning stage").selectOption("complete");
  const promo = notationExamples.find(ex => ex.topic === "promotion")!;
  const promoMove = notationMove(promo);
  await openMissionCard(page, promo.title);
  await dragPiece(page, promoMove.from, promoMove.to);
  const promoNames: Record<string, string> = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };
  const targetPromo = promoNames[promoMove.promotion!];
  await expect(page.getByRole("group", { name: "Choose promotion" })).toBeVisible();
  await page.getByRole("group", { name: "Choose promotion" }).getByRole("button", { name: targetPromo, exact: true }).click();
  await expect(heading(page, "Notation explored!")).toBeVisible();
});
