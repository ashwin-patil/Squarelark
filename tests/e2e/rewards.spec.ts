import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { starsFor, type LearningState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { beforePrizeReceipts, readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, start, visit } from "../fixtures/recall";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });

const today = "2028-03-01";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const updates = (page: Page) => page.getByRole("list", { name: "New explorer rewards" });
const treasure = (page: Page) => button(page, "Treasure").click();

async function open(page: Page, seed?: unknown) {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`));
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  if (seed) {
    await page.evaluate(seedProgress, seed);
    await page.reload();
  } else await page.getByTestId("create-profile").click();
  await expect(page.getByRole("button", { name: /Switch profile:/ })).toBeVisible();
}

async function screenshot(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
  await info.attach(name, { path, contentType: "image/png" });
}

test("SQ-15 AC-02/03: Treasure keeps legacy and interrupted stickers; keyboard Done works offline", async ({ page, context }, info) => {
  let state = explorer();
  for (const id of ["piece-01", "square-01", "rook-01", "rook-02"]) state = play(state, id);
  state = play(state, "rook-03", { ...visit, sessionId: "next-visit" });
  const badge = state.profiles[0].badges.find(b => b.id === "rook")!;
  await open(page, { ...state, profiles: state.profiles.map(beforePrizeReceipts) });
  await treasure(page);
  const heading = page.getByRole("heading", { name: "Your castle" });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sticker book" })).toBeVisible();
  await expect(page.getByText("In your sticker book", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Open sticker earned/ })).toHaveCount(0);

  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline play");
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  await page.locator("summary").filter({ hasText: "The Knight Trail" }).press("Enter");
  await page.getByTestId("continue-knight-trail").press("Enter");
  await square(page, "d4").press("Enter");
  await square(page, "e6").press("Enter");
  await expect(page.getByRole("heading", { name: "Your first knight trophy!" })).toBeFocused();
  await expect(updates(page)).toContainText("New daily sticker");
  await expect(updates(page)).toContainText("+10 Lark Stars");
  await expect(updates(page)).not.toContainText("New castle tower");
  const art = page.getByTestId("move-result").locator("svg");
  await expect(art).toHaveCSS("animation-name", "none");
  await screenshot(page, info, "saved-success-with-static-sticker");
  await button(page, "Done for now").press("Enter");

  await page.reload();
  await treasure(page);
  const pending = page.getByRole("button", { name: `Open sticker earned ${today}` });
  await expect(pending).toBeVisible();
  const stored = await page.evaluate(readProgress);
  expect(stored.profiles[0].viewedPrizeIds).toHaveLength(1);
  const totals = starsFor(stored.profiles[0], today);
  await expect(page.getByText(`${totals.rank} · ${totals.lifetime} total Lark Stars · ${totals.daily} today`)).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Jumping Island activities explored" })).toHaveAttribute("value", "2");
  await expect(page.getByRole("progressbar", { name: "Straight & Diagonal Kingdom activities explored" })).toHaveAttribute("value", "3");
  await expect(page.getByRole("img", { name: /castle with 3 trail towers, 1 lit badge windows and a golden pennant/ })).toBeVisible();
  expect(stored.profiles[0].badges.find(b => b.id === "rook")).toEqual(badge);
  await screenshot(page, info, "treasure-trophies-rank-worlds-and-stickers");
  await pending.press("Enter");
  await button(page, "Close sticker").press("Enter");
  await expect(page.getByText("In your sticker book", { exact: true })).toHaveCount(2);
  await page.reload();
  await treasure(page);
  await expect(pending).toHaveCount(0);
  await button(page, "See evidence for Rook traveler").press("Enter");
  await expect(page.getByRole("heading", { name: "Rook traveler evidence" })).toBeVisible();
  await expect(page.locator(".history-list li")).toHaveCount(badge.evidence.length);
});

test("SQ-15 AC-02: the pinned final puzzle shows one bonus and replay never pays", async ({ page }, info) => {
  await open(page);
  await openPractice(page, "Daily Puzzles");
  await button(page, "Start puzzles").press("Enter");
  const solve = async () => {
    await square(page, "d4").click();
    await button(page, "Next puzzle").click();
    await square(page, "b4").click();
    await button(page, "Check selection").click();
    await button(page, "Next puzzle").click();
    await square(page, "g7").click();
    await button(page, "Check selection").click();
  };
  await solve();
  await expect(updates(page)).toContainText("Includes 15 Daily Puzzles bonus stars");
  await screenshot(page, info, "accepted-daily-puzzle-bonus");
  await button(page, "Finish puzzles").click();
  const saved = await page.evaluate(readProgress);
  expect(saved.profiles[0].stars.awards.filter(a => a.reason === "daily-set")).toHaveLength(1);
  await button(page, "Replay puzzles").click();
  await solve();
  await expect(page.getByTestId("move-result")).toBeVisible();
  await expect(updates(page)).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(saved);
});

test("SQ-15 AC-02: a verified revisit pays exactly one persisted recall bonus", async ({ page }, info) => {
  let state: LearningState = play(explorer(), "move-bishop-02", visit, { id: "miss", outcome: "bad-trace" });
  state = play(play(state, "knight-01"), "knight-02");
  await open(page, state);
  await openPractice(page, "Explore worlds");
  await page.getByRole("button", { name: /Straight & Diagonal Kingdom/ }).press("Enter");
  const mission = page.getByRole("button", { name: /A different diagonal/ });
  const solve = async () => {
    await mission.press("Enter");
    for (const name of ["b6", "c5", "d4", "e3", "f2"]) await square(page, name).press("Enter");
    await button(page, "Check path").press("Enter");
  };
  await solve();
  await expect(updates(page)).toContainText("Includes 10 recall bonus stars");
  await screenshot(page, info, "accepted-recall-bonus");
  await button(page, "Done for now").press("Enter");
  await solve();
  await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  await expect(updates(page)).toHaveCount(0);
  const profile = (await page.evaluate(readProgress)).profiles[0];
  const bonus = profile.stars.awards.filter(a => a.reason === "recall");
  expect(bonus).toHaveLength(1);
  expect(profile.history.find(e => e.id === bonus[0].eventId)?.starEvidence).toEqual({ recallOf: "miss" });
  expect(profile.history.at(-1)?.starEvidence).toBeUndefined();
});
