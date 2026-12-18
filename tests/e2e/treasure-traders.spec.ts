import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce" });

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const board = (page: Page) => page.getByRole("img", { name: /facing board:/ });
const card = (page: Page, title: string) => page.getByRole("region", { name: "Activities in Treasure Traders" })
  .getByRole("button", { name: new RegExp(`^${title} `) });

async function createExplorer(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Treasure scout");
  await page.getByTestId("create-profile").tap();
  await expect(heading(page, "Your next stop")).toBeVisible();
}

async function openCard(page: Page, title: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Treasure Traders/ }).tap();
  await card(page, title).tap();
  await expect(heading(page, title)).toBeFocused();
}

test("SQ-19 AC-02: reveal a legal reply before judging and retry with retained assistance", async ({ page }) => {
  await createExplorer(page);
  const title = "Poisoned Cookie: two replies";
  await openCard(page, title);
  await button(page, "Give me a hint").tap();
  const hint = "Check both black pawns before judging the queen's capture.";
  await expect(page.getByText(hint)).toBeVisible();

  await page.reload();
  await openCard(page, title);
  await expect(page.getByText(hint)).toBeVisible();
  await button(page, /Play capture: White queen on d2 takes the pawn on a2/).tap();
  await button(page, "Check this capture").tap();
  await expect(heading(page, "Try again")).toBeFocused();
  await button(page, "Try another answer").press("Enter");
  await expect(heading(page, title)).toBeFocused();
  await button(page, /Play capture: White queen on d2 takes the rook on d5/).press("Enter");
  await expect(board(page)).toHaveAccessibleName(/d5 white queen/);
  await expect(button(page, "Check this capture")).toHaveCount(0);
  await button(page, "Show reply: c6 to d5").press("Enter");
  await expect(heading(page, "Black pawn on c6 takes the queen on d5.")).toBeFocused();
  await expect(board(page)).toHaveAccessibleName(/d5 black pawn/);
  await button(page, "Show reply: e6 to d5").tap();
  await expect(board(page)).toHaveAccessibleName(/c6 black pawn/);
  await expect(page.getByText("White took a rook. Black took a queen back.")).toBeVisible();
  await button(page, "Check this capture").press("Enter");
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === "treasure-poison-queen")
    .map(event => [event.diagnostic, event.assistance])).toEqual([["wrong-answer", "hinted"], ["solved", "hinted"]]);
});

test("SQ-19 AC-02: either free capture works offline and replay does not add Stars", async ({ page, context }) => {
  await createExplorer(page);
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  const title = "Free Cookie: pick either";
  await openCard(page, title);
  await button(page, /Play capture: White rook on a2 takes the pawn on a5/).tap();
  await expect(page.getByText("No legal move takes that piece back on this square.")).toBeVisible();
  await button(page, "Check this capture").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [first] = (await page.evaluate(readProgress)).profiles;
  expect(first.stars.awards.filter(award => award.subject === "treasure-free-choices@1").map(award => award.reason))
    .toEqual(["completion", "independent"]);
  await button(page, "Continue").tap();
  await expect(card(page, title)).toContainText("Revisit");
  await card(page, title).tap();
  await button(page, /Play capture: White knight on f3 takes the pawn on e5/).tap();
  await button(page, "Check this capture").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [replay] = (await page.evaluate(readProgress)).profiles;
  expect(replay.history.filter(event => event.activityId === "treasure-free-choices")
    .map(event => [event.diagnostic, event.assistance])).toEqual([["solved", "independent"], ["solved", "independent"]]);
  expect(replay.stars.awards).toEqual(first.stars.awards);
  expect(replay.journey).toEqual(first.journey);
});
