import { expect, test, type Page } from "@playwright/test";
import { openJournal, openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const title = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const card = (page: Page, name: string) => page.locator(".mission-link").filter({ has: page.getByText(name, { exact: true }) });

async function createExplorer(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Fluency scout");
  await page.getByTestId("create-profile").tap();
  await expect(title(page, "Your next stop")).toBeVisible();
}

async function openBoard(page: Page, world: RegExp, name: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: world }).tap();
  await card(page, name).tap();
  await expect(title(page, name)).toBeVisible();
}

async function draw(page: Page, path: string[]) {
  await square(page, path[0]).scrollIntoViewIfNeeded();
  for (const [index, coordinate] of path.entries()) {
    const box = await square(page, coordinate).boundingBox();
    if (!box) throw new Error(`Missing board square: ${coordinate}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    if (!index) await page.mouse.down();
  }
  await page.mouse.up();
}

test.use({ reducedMotion: "reduce" });

test("SQ-17 AC-02: replay a guide, revise a touched knight shortcut, and save one assisted solve", async ({ page }) => {
  await createExplorer(page);
  const name = "Draw one jump";
  await openBoard(page, /Jumping Island/, name);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await button(page, "Replay guide").tap();
  await expect(page.getByText(/Follow the gold path/)).toBeVisible();
  await square(page, "b1").tap();
  await square(page, "c3").tap();
  await button(page, "Check path").tap();
  await expect(page.getByText(/That ribbon does not fit/)).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);

  await button(page, "Clear path").tap();
  await draw(page, ["b1", "b2", "b3", "c3"]);
  await expect(page.getByText("Ribbon: b1 → b2 → b3 → c3", { exact: true })).toBeVisible();
  await button(page, "Check path").tap();
  await expect(title(page, "Nicely explored!")).toBeFocused();
  await expect(square(page, "c3")).toHaveAccessibleName(/white knight/);
  await button(page, "Continue").tap();
  await expect(card(page, name)).toContainText("Revisit");
  await openJournal(page, "tap");
  const solve = page.locator(".history-list li").filter({ hasText: name }).filter({ hasText: "Completed" });
  await expect(solve).toHaveCount(1);
  await expect(solve).toContainText("With a demonstration");
  await expect(solve).toContainText("Skills: Knight movement");
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === "fluency-knight-copy")
    .map(event => [event.outcome, event.assistance, event.skills])).toEqual([
    ["practice", "demonstrated", ["movement-knight"]],
    ["completed", "demonstrated", ["movement-knight"]],
  ]);
});

test("SQ-17 AC-02: flip a crowded Black pawn board and revise a keyboard answer after saved help", async ({ page }) => {
  await createExplorer(page);
  const name = "One step or a capture";
  await openBoard(page, /Chess Playground/, name);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await button(page, "Get a hint").tap();
  await expect(page.getByText(/The pawn can stop on the empty square ahead/)).toBeVisible();
  await page.reload();
  await openBoard(page, /Chess Playground/, name);
  await expect(page.getByText(/The pawn can stop on the empty square ahead/)).toBeVisible();
  await button(page, "Black-facing").tap();
  const flipped = page.getByRole("group", { name: "Chessboard, Black-facing" });
  await expect(flipped.locator("[data-square]").first()).toHaveAttribute("data-square", "h1");
  await expect(square(page, "b7")).toHaveAccessibleName(/black pawn/);
  await square(page, "b6").tap();
  await square(page, "a6").tap();
  await button(page, "Check selection").tap();
  await expect(page.getByText(/You can revise your answer/)).toBeVisible();
  await square(page, "a6").tap();
  await square(page, "b7").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "c6")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Check selection").press("Enter");
  await expect(title(page, "Nicely explored!")).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.completed["fluency-pawn-short-start"]).toBe("hinted");
  expect(profile.history.filter(event => event.activityId === "fluency-pawn-short-start")
    .map(event => [event.outcome, event.assistance, event.skills])).toEqual([
    ["practice", "hinted", ["movement-pawn"]],
    ["completed", "hinted", ["movement-pawn"]],
  ]);
});

test("SQ-17 AC-02: use two real knight landings on an unfamiliar board without arrows or extra completion", async ({ page }) => {
  await createExplorer(page);
  await openBoard(page, /Jumping Island/, "Two jumps to e5");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await square(page, "b8").tap();
  await square(page, "d7").tap();
  await expect(page.getByText("First landing: d7. Now choose the second landing.")).toBeVisible();
  await expect(square(page, "d7")).toHaveAccessibleName(/black knight/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await square(page, "e5").tap();
  await expect(title(page, "Nicely explored!")).toBeVisible();
  await expect(square(page, "e5")).toHaveAccessibleName(/black knight/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toMatchObject([
    { activityId: "fluency-knight-two-jumps", outcome: "completed", assistance: "independent", skills: ["movement-knight"] },
  ]);
});
