import { expect, test, type Page } from "@playwright/test";
import { notationCatalog } from "../../src/engine";
import { beginPractice, ensureAdventure, ensureDailyPuzzles, migrate } from "../../src/learning";
import { notationMove, notationQuestion } from "../../src/notation";
import { worldTrailFor } from "../../src/worldTrails";
import { openPractice } from "../fixtures/navigation";
import { classicStart, readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const trail = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const chooser = (page: Page) => page.getByLabel("Choose a world");

async function createExplorer(page: Page, name: string) {
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await expect(button(page, "Journey map")).toBeVisible();
}

test("matched device evidence for selecting a different world", async ({ page, browserName }, info) => {
  await page.setViewportSize(browserName === "webkit" ? { width: 768, height: 1024 } : { width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await createExplorer(page, "Fern");
  await button(page, "Journey map").click();
  await button(page, "Explore worlds").tap();
  await chooser(page).selectOption("endgame");
  await expect(trail(page, "Endgame Valley").getByRole("button", { name: "Next: Walk with a friend" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("world-trail-after.png"), animations: "disabled" });
});

test("a world trail suggests the next board and returns without consuming the Journey", async ({ page, context, browserName }) => {
  await page.setViewportSize(browserName === "webkit" ? { width: 768, height: 1024 } : { width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await createExplorer(page, "Moss");
  const original = (await page.evaluate(readProgress)).profiles[0];
  await button(page, "Journey map").press("Enter");
  await button(page, "Explore worlds").press("Enter");
  await expect(chooser(page).locator("option")).toHaveCount(15);
  await chooser(page).focus();
  await chooser(page).selectOption("endgame");
  await expect(chooser(page)).toBeFocused();
  const world = trail(page, "Endgame Valley");
  await expect(world.getByRole("status")).toHaveText(/0 of \d+ trail stops completed/);
  await expect(page.getByRole("heading", { name: "Explore the worlds" })).toBeVisible();
  await world.getByRole("button", { name: "Next: Walk with a friend" }).tap();
  if (browserName === "chromium") {
    expect((await page.getByRole("group", { name: /Chessboard/ }).boundingBox())?.width).toBeGreaterThanOrEqual(220);
  }
  await page.getByTestId("square-b2").tap();
  await page.getByTestId("square-b3").tap();
  await button(page, "Next: A new neighbor").tap();
  await expect(page.getByRole("heading", { name: "A new neighbor" })).toBeVisible();
  await button(page, "Back to world trail").press("Enter");
  await expect(world.getByRole("status")).toHaveText(/1 of \d+ trail stops completed/);
  await expect(world.getByRole("button", { name: "Next: A new neighbor" })).toBeVisible();
  await world.getByRole("button", { name: "Next world: Opening Academy" }).press("Enter");
  await expect(trail(page, "Opening Academy").getByRole("heading", { name: "Opening Academy" })).toBeFocused();
  await expect(page.getByRole("main").getByRole("heading", { name: "Explore the worlds" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await button(page, "Back to Journey map").tap();
  await expect(page.getByRole("button", { name: "Meet the pawn, Current stop, recommended next" })).toBeVisible();
  const solved = (await page.evaluate(readProgress)).profiles[0];
  expect(solved.journey).toEqual(original.journey);
  expect(solved.practice).toEqual(original.practice);
  expect(solved.adventure).toEqual(original.adventure);
  expect(solved.puzzles).toEqual(original.puzzles);
  expect(solved.history.map(e => [e.activityId, e.journeyPosition])).toEqual([["endgame-friend", undefined]]);
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline", { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await openPractice(page, "Explore worlds", "tap");
  await chooser(page).selectOption("endgame");
  await expect(world.getByRole("button", { name: "Next: A new neighbor" })).toBeVisible();
  await button(page, "Switch profile: Moss").tap();
  await createExplorer(page, "Fern");
  await openPractice(page, "Explore worlds");
  await chooser(page).selectOption("endgame");
  await expect(world.getByRole("button", { name: "Next: Walk with a friend" })).toBeVisible();
});

test("Vision markers and notation keep their own prompts before returning to a world trail", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Fern");
  await openPractice(page, "Explore worlds", "tap");
  await chooser(page).selectOption("vision");
  const vision = trail(page, "Vision Valley");
  await vision.getByRole("button", { name: "Next: Vision practice" }).tap();
  await page.getByTestId("square-a4").tap();
  await expect(button(page, "Next marker")).toBeVisible();
  await button(page, "Done for now").tap();
  await vision.getByRole("button", { name: "Resume: Vision practice" }).tap();
  for (const square of ["b4", "h8", "f2"]) {
    await page.getByTestId(`square-${square}`).tap();
    await button(page, square === "f2" ? "Finish round" : "Next marker").tap();
  }
  await expect(vision.getByRole("status")).toHaveText("Trail complete. 1 of 1 trail stops completed.");
  await vision.getByRole("button", { name: "Open Read the Move" }).tap();
  await expect(page.getByRole("heading", { name: "Read the Move", exact: true })).toBeVisible();
  await button(page, "Back to world trail").tap();
  await expect(vision).toBeVisible();
  const example = notationCatalog.find(mission => mission.id === "notation-numbers-01")!;
  const move = notationMove(example);
  await vision.getByText("All stops in Vision Valley", { exact: true }).tap();
  await vision.getByRole("button", { name: `${example.title} Upcoming · Optional` }).tap();
  await page.getByTestId(`square-${move.from}`).tap();
  await page.getByTestId(`square-${move.to}`).tap();
  await expect(button(page, "Return to trail")).toHaveCount(0);
  await button(page, notationQuestion(example)!.answer).tap();
  await button(page, "Return to trail").tap();
  await expect(vision).toBeVisible();
  const profile = (await page.evaluate(readProgress)).profiles[0];
  expect(profile.journey.cursor).toBe(0);
  expect(profile.history.filter(e => e.vision?.roundId).map(e => e.activityId)).toEqual(["vision-a4", "vision-b4", "vision-h8", "vision-f2"]);
});

test("selecting Vision in the activity catalog brings its launchers into view, even on repeat", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await createExplorer(page, "Fern");
  await openPractice(page, "Explore worlds", "tap");
  const card = page.getByRole("group", { name: "Worlds", exact: true }).getByRole("button", { name: /Vision Valley/ });
  const catalog = trail(page, "Activities in Vision Valley");
  const heading = catalog.getByRole("heading", { name: "Vision Valley" });
  const practice = catalog.getByRole("button", { name: "Open Vision practice" });
  const notation = catalog.getByRole("button", { name: "Open Read the Move" });
  await card.scrollIntoViewIfNeeded();
  await card.tap();
  await expect(heading).toBeFocused();
  await expect(practice).toBeInViewport();
  await expect(notation).toBeInViewport();

  await card.scrollIntoViewIfNeeded();
  await card.press("Enter");
  await expect(heading).toBeFocused();
  await expect(practice).toBeInViewport();
  await expect(notation).toBeInViewport();
  await practice.tap();
  await expect(page.getByRole("heading", { name: "Vision practice", exact: true })).toBeVisible();
});

test("a completed Masters trail can finish or revisit while an optional line remains resumable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const state = migrate(classicStart);
  const profile = state.profiles[0];
  const { stops } = worldTrailFor("puzzles", profile);
  for (const stop of stops.filter(stop => !stop.optional)) profile.completed[stop.id] = "independent";
  await page.evaluate(seedProgress, state);
  await page.reload();
  await openPractice(page, "Explore worlds", "tap");
  await chooser(page).selectOption("puzzles");
  const masters = trail(page, "Puzzle Masters");
  await masters.getByRole("list", { name: "Nearby world trail stops" })
    .getByRole("button", { name: /\d+\. Twin beacons Upcoming · Optional/ }).tap();
  await page.getByTestId("square-a1").tap();
  await page.getByTestId("square-a8").tap();
  await button(page, "Pause puzzle").tap();

  await expect(masters.getByRole("status")).toHaveText(/^Trail complete\./);
  await expect(masters.getByRole("button", { name: "Resume: Twin beacons" })).toBeVisible();
  await expect(masters.getByRole("button", { name: `Revisit ${stops[0].title}` })).toBeVisible();
  await masters.getByRole("button", { name: "Finish and return to Journey map" }).tap();
  await expect(page.getByRole("button", { name: /Current stop, recommended next/ })).toHaveAccessibleName(/Follow the lanterns/);
});

test("an optional Masters line pauses on its required reply and resumes on the same trail", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Fern");
  await openPractice(page, "Explore worlds", "tap");
  await chooser(page).selectOption("puzzles");
  const masters = trail(page, "Puzzle Masters");
  await masters.getByText("All stops in Puzzle Masters", { exact: true }).tap();
  await masters.getByRole("button", { name: /\d+\. Twin beacons Upcoming · Optional/ }).tap();
  await page.getByTestId("square-a1").tap();
  await page.getByTestId("square-a8").tap();
  await expect(button(page, "Show reply")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Next:/ })).toHaveCount(0);
  await button(page, "Pause puzzle").tap();
  await masters.getByRole("button", { name: "Resume: Twin beacons" }).tap();
  await expect(page.getByText(/Example reply for Black/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Next:/ })).toHaveCount(0);
  await page.getByTestId("square-e1").tap();
  await page.getByTestId("square-e8").tap();
  await expect(page.getByRole("button", { name: /^Next:/ })).toBeVisible();
  await button(page, "Done for now").tap();
  await expect(masters.getByRole("button", { name: "Resume: Twin beacons" })).toHaveCount(0);
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.map(e => [e.activityId, e.diagnostic, e.journeyPosition])).toEqual([
    ["masters-21", "progress", undefined], ["masters-21", "solved", undefined],
  ]);
  expect(profile.journey.cursor).toBe(0);
});

test("a completed trail stop can be replayed without spending pinned checkpoints or awarding again", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  let state = migrate(classicStart);
  const id = state.activeId!;
  state = beginPractice(ensureDailyPuzzles(ensureAdventure(state, id), id), id, ["file-01"]);
  const original = state.profiles[0];
  await page.evaluate(seedProgress, state);
  await page.reload();
  await openPractice(page, "Explore worlds", "tap");
  await chooser(page).selectOption("endgame");
  const world = trail(page, "Endgame Valley");
  const play = async () => {
    await page.getByTestId("square-b2").tap();
    await page.getByTestId("square-b3").tap();
    await button(page, "Done for now").tap();
  };
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(original);
  await world.getByRole("button", { name: "Next: Walk with a friend" }).tap();
  await play();
  const first = (await page.evaluate(readProgress)).profiles[0];
  await world.getByRole("list", { name: "Nearby world trail stops" })
    .getByRole("button", { name: /Walk with a friend Completed · Replay/ }).tap();
  await play();
  const second = (await page.evaluate(readProgress)).profiles[0];
  expect(first.stars.awards.length).toBeGreaterThan(original.stars.awards.length);
  expect(second.stars.awards).toEqual(first.stars.awards);
  expect(second).toMatchObject({ journey: original.journey, practice: original.practice, adventure: original.adventure, puzzles: original.puzzles });
  await button(page, "Back to Journey map").tap();
  await expect(page.getByRole("button", { name: /Current stop, recommended next/ })).toHaveAccessibleName(/Follow the lanterns/);
});
