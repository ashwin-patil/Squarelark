import { expect, test, type Page } from "@playwright/test";
import { createProfile, emptyState, recordEvent } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const status = (page: Page) => page.getByRole("status").filter({ hasText: /to move/ });
const league = "Play: Mini Chess League";

async function openLeague(page: Page) {
  await openPractice(page, league, "tap");
  await expect(page.getByRole("heading", { name: "Mini Chess League" })).toBeVisible();
}

async function move(page: Page, from: string, to: string) {
  await square(page, from).tap();
  await square(page, to).tap();
}

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.tags.includes("@offline")) await openForOfflinePlay(page);
  else await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  let state = createProfile(emptyState(), "Sky", "owl");
  const id = state.activeId!;
  state = recordEvent(state, id, {
    id: "first", activityId: "piece-04", sessionId: "trip", journeyPosition: 0,
    outcome: "completed", assistance: "independent",
  });
  state = createProfile(state, "Leaf", "frog");
  state.profiles[1].settings.paused = true;
  await page.evaluate(seedProgress, { ...state, activeId: id });
  await page.reload();
  await openLeague(page);
});

test("SQ-26 AC-02: seven open boards, touch turns, help, finish and unscored replay", async ({ page }) => {
  const before = await page.evaluate(readProgress);
  expect(before.profiles[0].journey.cursor).toBe(1);
  await expect(page.getByText(/Pass and play/)).toBeVisible();
  await expect(page.getByText(/Leaving or reloading starts the board over/)).toBeVisible();
  const stages = page.getByRole("group", { name: "League stages" }).getByRole("button");
  await expect(stages).toHaveCount(7);
  for (let i = 0; i < 7; i++) {
    await expect(stages.nth(i)).toBeEnabled();
    await expect(stages.nth(i)).toContainText(i < 4 ? "Simplified drill" : "Legal chess");
  }
  await stages.nth(1).tap();
  await expect(status(page)).toContainText("White to move");
  await square(page, "g8").tap();
  await expect(status(page)).toContainText("Choose a White piece");
  await move(page, "b1", "b3");
  await expect(status(page)).toContainText("White to move");
  await button(page, "Get a hint").tap();
  await expect(page.getByText(/Only the landing square counts/)).toBeVisible();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await move(page, "b1", "c3");
  await expect(status(page)).toContainText("Black to move");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await expect(square(page, "c3")).not.toHaveAccessibleName(/highlighted goal/);
  await move(page, "g8", "f6");
  await expect(status(page)).toContainText("White to move");
  await move(page, "c3", "e4");
  await expect(page.getByRole("heading", { name: "White collected two stars!" })).toBeFocused();
  await expect(square(page, "g8")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Replay").tap();
  await expect(square(page, "b1")).toHaveAccessibleName(/white knight/);
  await expect(square(page, "c3")).toHaveAccessibleName(/highlighted goal/);
  await expect(status(page)).toContainText("Turn 1 of 12");
  await move(page, "b1", "c3");
  await move(page, "g8", "f6");
  await move(page, "c3", "e4");
  await button(page, "Next stage").tap();
  await expect(page.getByRole("heading", { name: "Rook patrol" })).toBeFocused();
  expect(await page.evaluate(readProgress)).toEqual(before);
});

test("SQ-26 AC-02: keyboard promotion, cancel, restart and deliberate exit", async ({ page }) => {
  await page.getByRole("button", { name: /Royal escorts/ }).press("Enter");
  await expect(status(page)).toContainText("Black to move");
  await square(page, "h3").focus();
  for (const key of ["Enter", "ArrowDown", "Enter"]) await page.keyboard.press(key);
  await expect(square(page, "h2")).toHaveAccessibleName(/black pawn/);
  await move(page, "c6", "b7");
  await square(page, "h2").focus();
  for (const key of ["Enter", "ArrowDown", "Enter"]) await page.keyboard.press(key);
  await expect(button(page, "Queen")).toBeFocused();
  await button(page, "Cancel").press("Enter");
  await expect(square(page, "h2")).toBeFocused();
  await move(page, "h2", "h1");
  await button(page, "Knight").press("Enter");
  await expect(page.getByRole("heading", { name: "Black promoted a pawn!" })).toBeFocused();
  await expect(page.getByText(/practice goal, not a chess win/)).toBeVisible();
  await expect(square(page, "h1")).toHaveAccessibleName(/black knight/);
  await button(page, "Replay").press("Enter");
  await move(page, "h3", "h2");
  await button(page, "Restart").press("Enter");
  await expect(square(page, "h3")).toHaveAccessibleName(/black pawn/);
  await move(page, "h3", "h2");
  await button(page, "Leave board").press("Enter");
  await expect(square(page, "b7")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Keep playing").press("Enter");
  await expect(square(page, "h2")).toBeFocused();
  await expect(square(page, "h2")).toHaveAccessibleName(/black pawn/);
  await button(page, "Leave board").press("Enter");
  await button(page, "Leave without saving").press("Enter");
  await expect(page.getByRole("heading", { name: "Mini Chess League" })).toBeFocused();
  await page.getByRole("button", { name: /Royal escorts/ }).tap();
  await expect(square(page, "h3")).not.toHaveAccessibleName(/black pawn/);
  await expect(square(page, "g3")).toHaveAccessibleName(/black pawn/);
  await move(page, "g3", "g2");
  await expect(square(page, "g2")).toHaveAccessibleName(/black pawn/);
  await button(page, "Restart").press("Enter");
  await expect(square(page, "g3")).toHaveAccessibleName(/black pawn/);
});

test("SQ-26 AC-02: repeated jumps stop at the limit, not a chess draw", async ({ page }) => {
  await page.getByRole("button", { name: /Knight picnic/ }).tap();
  for (let i = 0; i < 3; i++) {
    await move(page, "b1", "a3");
    await move(page, "g8", "h6");
    await move(page, "a3", "b1");
    await move(page, "h6", "g8");
  }
  await expect(page.getByRole("heading", { name: "Turn limit reached." })).toBeFocused();
  await expect(page.getByText(/not a win or a draw/)).toBeVisible();
  await expect(status(page)).toHaveCount(0);
  await expect(square(page, "b1")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Done for now").tap();
  await button(page, "Back to Practice").tap();
  await expect(button(page, league)).toBeEnabled();
});

test("SQ-26 AC-02: a profile switch clears play and a paused explorer cannot start", async ({ page }) => {
  await page.getByRole("button", { name: /Pawn crossing/ }).tap();
  await move(page, "c5", "b6");
  await button(page, "Switch profile: Sky").tap();
  await page.getByRole("button", { name: /Leaf/ }).tap();
  await expect(page.getByText(/Play is paused for Leaf/)).toBeVisible();
  await button(page, "Practice").tap();
  await expect(button(page, league)).toBeDisabled();
  await button(page, "Switch profile: Leaf").tap();
  await page.getByRole("button", { name: /Sky/ }).tap();
  await openLeague(page);
  await page.getByRole("button", { name: /Pawn crossing/ }).tap();
  await expect(status(page)).toContainText("White to move");
  await expect(square(page, "b5")).toHaveAccessibleName(/white pawn/);
  await expect(square(page, "a6")).toHaveAccessibleName(/black pawn/);
  await expect(square(page, "b6")).not.toHaveAccessibleName(/white pawn/);
});

test("SQ-26 AC-02: offline reload restarts; chess distinguishes mate from stalemate", { tag: "@offline" }, async ({ page, context }) => {
  const before = await page.evaluate(readProgress);
  await expectOfflineReady(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: /Two little teams/ }).tap();
  await move(page, "h8", "h1");
  await expect(status(page)).toContainText("Check");
  await move(page, "d2", "d4");
  await expect(square(page, "d2")).toHaveAccessibleName(/white pawn/);
  await page.reload();
  await expect(page.getByTestId("continue-journey")).toHaveText("Continue");
  await openLeague(page);
  await page.getByRole("button", { name: /Two little teams/ }).tap();
  await expect(square(page, "h8")).toHaveAccessibleName(/black rook/);
  await button(page, "Leave board").tap();
  await page.getByRole("button", { name: /The rook net/ }).tap();
  await move(page, "b1", "b5");
  await expect(page.getByRole("heading", { name: "Stalemate. Draw." })).toBeFocused();
  await button(page, "Replay").tap();
  await move(page, "b1", "h1");
  await expect(page.getByRole("heading", { name: "Checkmate. White wins!" })).toBeFocused();
  await expect(square(page, "h8")).toHaveAccessibleName(/black king/);
  expect(await page.evaluate(readProgress)).toEqual(before);
});
