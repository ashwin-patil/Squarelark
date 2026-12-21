import { expect, test, type Page } from "@playwright/test";
import { createProfile } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play } from "../fixtures/recall";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const cues = (page: Page) => page.locator("[data-move-cue]");
const league = "Play: Mini Chess League";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const scout = play(explorer(), "move-pawn-02", { today: "2026-01-01", sessionId: "practice" });
  const state = createProfile(scout, "Leaf", "frog");
  await page.evaluate(seedProgress, { ...state, activeId: scout.activeId });
  await page.reload();
  await openPractice(page, league, "tap");
});

test("#121 AC-01/AC-03: tap, keyboard and drag agree; restart and explorer change clear cues", async ({ page }, info) => {
  const before = await page.evaluate(readProgress);
  const crossing = page.getByRole("button", { name: /Pawn crossing/ });
  await crossing.tap();
  await square(page, "c5").tap();
  await expect(cues(page)).toHaveCount(2);
  await expect(square(page, "c6")).toHaveAccessibleName(/possible move/);
  await expect(square(page, "b6")).toHaveAccessibleName(/black pawn, possible capture/);
  await expect(square(page, "c6").locator('[data-move-cue="dot"]')).toHaveCSS("pointer-events", "none");
  await expect(square(page, "b6").locator('[data-move-cue="ring"]')).toHaveCSS("pointer-events", "none");
  await expect(page.getByText(/Dots show where you can move.*Rings/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("guided-pawn.png"), fullPage: true, animations: "disabled" });
  await square(page, "f4").press("Enter");
  await expect(square(page, "b6")).not.toHaveAccessibleName(/possible capture/);
  await expect(square(page, "g5")).toHaveAccessibleName(/possible capture/);
  await page.keyboard.press("Enter");
  await expect(cues(page)).toHaveCount(0);
  await square(page, "c5").hover();
  const target = await square(page, "b6").boundingBox();
  if (!target) throw new Error("Missing capture square b6");
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 4 });
  await expect(cues(page)).toHaveCount(2);
  await page.mouse.up();
  await expect(square(page, "b6")).toHaveAccessibleName(/white pawn/);
  await expect(cues(page)).toHaveCount(0);
  await square(page, "g5").tap();
  await expect(square(page, "f4")).toHaveAccessibleName(/possible capture/);
  await button(page, "Restart").tap();
  await expect(cues(page)).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(before);
  await square(page, "c5").tap();
  await button(page, "Switch profile: Scout").tap();
  await page.getByRole("button", { name: /Leaf/ }).tap();
  await openPractice(page, league, "tap");
  await crossing.tap();
  await square(page, "c5").tap();
  await expect(square(page, "c5")).toHaveAccessibleName(/selected/);
  await expect(cues(page)).toHaveCount(0);
  await square(page, "b6").tap();
  await expect(square(page, "b6")).toHaveAccessibleName(/white pawn/);
});

test("#121 AC-02/AC-03: one landing per promotion, no cues while choosing or after cancel", async ({ page }, info) => {
  await page.getByRole("button", { name: /Royal escorts/ }).tap();
  await square(page, "b7").tap();
  await expect(square(page, "c6")).toHaveAccessibleName(/light square, white pawn, possible capture/);
  await expect(square(page, "b6")).toHaveAccessibleName(/dark square, possible move/);
  await page.screenshot({ path: info.outputPath("guided-black-pawn.png"), fullPage: true, animations: "disabled" });
  for (const id of ["h3", "h2", "c6", "b7", "h2"]) await square(page, id).tap();
  await expect(cues(page)).toHaveCount(1);
  await square(page, "h1").tap();
  await expect(button(page, "Queen")).toBeFocused();
  await expect(cues(page)).toHaveCount(0);
  await button(page, "Cancel").tap();
  await expect(square(page, "h2")).toBeFocused();
  await expect(cues(page)).toHaveCount(0);
});

test("#121 AC-02/AC-03: en passant names both squares and never suggests landing on the pawn", async ({ page }) => {
  await page.getByRole("button", { name: /Two little teams/ }).tap();
  await square(page, "g7").tap();
  await square(page, "g5").tap();
  await square(page, "f5").tap();
  await expect(square(page, "g5")).toHaveAccessibleName(/can be taken en passant by landing on g6/);
  await expect(square(page, "g6")).toHaveAccessibleName(/capture en passant.*pawn on g5/);
  await square(page, "g6").tap();
  await expect(square(page, "g6")).toHaveAccessibleName(/white pawn/);
  await expect(square(page, "g5")).not.toHaveAccessibleName(/pawn/);
  await expect(cues(page)).toHaveCount(0);
});

test("#121 AC-01/AC-03: independent Black gets no cues until switching to help; pause and navigation hide them", async ({ page }) => {
  const before = await page.evaluate(readProgress);
  await page.getByRole("button", { name: /Play my way/ }).tap();
  await button(page, "Black").tap();
  await button(page, "Start game").tap();
  await expect(page.getByText(/Your turn/)).toBeVisible();
  await square(page, "a7").press("Enter");
  await expect(square(page, "a7")).toHaveAccessibleName(/selected/);
  await expect(cues(page)).toHaveCount(0);
  await button(page, "Switch to help").tap();
  await expect(cues(page)).toHaveCount(2);
  for (const id of ["a6", "a5"]) await expect(square(page, id)).toHaveAccessibleName(/possible move/);
  await button(page, "Pause").tap();
  await expect(cues(page)).toHaveCount(0);
  await button(page, "Resume").tap();
  await expect(cues(page)).toHaveCount(2);
  await square(page, "b8").tap();
  await expect(cues(page)).toHaveCount(0);
  await square(page, "a7").tap();
  await button(page, "Practice").tap();
  await expect(cues(page)).toHaveCount(0);
  await expect(page.getByText("Guidance used.")).toBeVisible();
  await button(page, "Leave without saving").tap();
  await expect(button(page, league)).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
});

test("#121 AC-01: knowing pawn movement does not reveal a capture exercise", async ({ page }) => {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Chess Playground/ }).tap();
  await page.locator(".mission-link").filter({ hasText: "One step or a capture" }).tap();
  await square(page, "b7").tap();
  await expect(cues(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /possible move|possible capture/ })).toHaveCount(0);
});
