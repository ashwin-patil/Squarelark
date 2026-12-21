import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const profile = async (page: Page) => (await page.evaluate(readProgress)).profiles[0];
const solved = (page: Page) => page.getByRole("heading", { name: "Puzzle solved!" });

async function open(page: Page, title: string, world = "Tactics Mountain") {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(world) }).tap();
  await button(page, `${title} Explore`).tap();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeFocused();
}

async function hiddenAnswer(page: Page) {
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(0);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /highlighted goal/ })).toHaveCount(0);
  await expect(page.getByText(/Try together:/)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-28T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("textbox").fill("Mountain scout");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
});

test("SQ-21 AC-02: guided jump, independent pawn match and an unnamed Daily transfer", async ({ page }) => {
  await open(page, "Look together: two targets", "Pattern Academy");
  await expect(square(page, "e4")).toHaveAccessibleName(/highlighted goal/);
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(2);
  await square(page, "e4").tap();
  await button(page, "Try a new board").tap();
  await expect(page.getByRole("heading", { name: "Find a fork" })).toBeFocused();
  await hiddenAnswer(page);
  await square(page, "b4").press("Enter");
  await expect(page.getByRole("heading", { name: "Pattern spotted!" })).toBeFocused();
  expect((await profile(page)).history.map(event => event.assistance)).toEqual(["demonstrated", "independent"]);
  await page.reload();
  await openPractice(page, "Daily Puzzles");
  await expect(page.getByText("Across the brook")).toBeVisible();
  await button(page, "Start puzzles").tap();
  await square(page, "d4").tap();
  await button(page, "Next puzzle").tap();
  await square(page, "b4").tap();
  await button(page, "Check selection").tap();
  await button(page, "Next puzzle").tap();
  await expect(page.getByRole("heading", { name: "Across the brook" })).toBeFocused();
  await hiddenAnswer(page);
  await expect(page.locator(".activity")).not.toContainText(/fork|c7|jump/i);
  await square(page, "d5").tap();
  await square(page, "c7").tap();
  await expect(solved(page)).toBeFocused();
  await expect(page.getByTestId("move-result")).toContainText(/knight fork/i);
  await button(page, "Finish puzzles").tap();
  await expect(page.getByText(/^3 of 3 solved/)).toBeVisible();
  const saved = await profile(page);
  expect(saved.history.at(-1)).toMatchObject({ activityId: "climb-brook", assistance: "independent", puzzle: { position: 2 } });
  expect(saved.stars.awards.filter(a => a.reason === "daily-set")).toHaveLength(1);
});

test("SQ-21 AC-02: a legal fork is refuted, help persists and No trick earns just one completion", async ({ page }) => {
  await open(page, "Mossy steps");
  await hiddenAnswer(page);
  await square(page, "d5").tap();
  await square(page, "c7").tap();
  await expect(page.getByText(/b8 takes on c7/)).toBeVisible();
  await expect(square(page, "d5")).toHaveAccessibleName(/white knight/);
  await expect(solved(page)).toHaveCount(0);
  expect((await profile(page)).stars.awards).toEqual([]);
  await page.reload();
  await open(page, "Mossy steps");
  await button(page, "Show me").tap();
  await expect(page.getByText(/Try together: No trick/)).toBeVisible();
  await button(page, "No trick").tap();
  await expect(solved(page)).toBeFocused();
  await expect(page.getByTestId("move-result")).toContainText(/bishop can take/i);
  const saved = await profile(page);
  expect(saved.history.map(e => [e.diagnostic, e.assistance])).toEqual([["wrong-answer", "independent"], ["solved", "demonstrated"]]);
  expect(saved.stars.awards.filter(a => a.subject === "climb-moss@1").map(a => a.reason)).toEqual(["completion"]);
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.reload();
  await button(page, "Practice").tap();
  await expect(page.getByText(/Try Skipping stones/)).toBeVisible();
  await button(page, "Quick Play").tap();
  await button(page, "Start activity").tap();
  await hiddenAnswer(page);
  await button(page, "No trick").tap();
  await expect(solved(page)).toBeVisible();
  const after = await profile(page);
  expect(after.history.at(-1)).toMatchObject({ activityId: "climb-stream", assistance: "independent" });
  expect(after.practice?.completedEventIds).toEqual([after.history.at(-1)!.id]);
  expect(after.journey).toEqual(saved.journey);
});

test("SQ-21 AC-02: defend with a different move from the demonstration in reduced motion", async ({ page }) => {
  await open(page, "Tall pines");
  await hiddenAnswer(page);
  await expect(button(page, "No trick")).toHaveCount(0);
  await square(page, "g1").press("Enter");
  await square(page, "h1").press("Enter");
  await expect(page.getByText(/e8 to e1.*checkmate/)).toBeVisible();
  await button(page, "Show me").tap();
  await expect(page.getByText("Try together: f2 to f3.")).toBeVisible();
  // A vertical SVG path has zero bounding width even when painted.
  const arrow = page.getByTestId("answer-arrow");
  await expect(arrow).toHaveAttribute("d", "M550 634 L550 576");
  await expect(arrow).toHaveCSS("stroke-width", "9px");
  await expect(page.locator(".answer-guide").filter({ has: arrow })).toHaveCSS("opacity", "0.75");
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await expect(page.locator("svg").filter({ has: arrow })).toBeVisible();
  await square(page, "h2").tap();
  await square(page, "h3").tap();
  await expect(solved(page)).toBeFocused();
  await expect(square(page, "h3")).toHaveAccessibleName(/white pawn/);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  expect(await page.locator(".board").evaluate(board => board.getAnimations({ subtree: true }).length)).toBe(0);
  expect((await profile(page)).history.at(-1)).toMatchObject({ activityId: "climb-pine", assistance: "demonstrated", diagnostic: "solved" });
});
