import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, returning, visit } from "../fixtures/recall";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);

async function open(page: Page) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Puzzle Masters/ }).tap();
}
async function settings(page: Page) {
  await button(page, "Grown-ups").tap();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").tap();
}

test("SQ-25 AC-03: opt in, pause a line, resume offline with help, earn once and return", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("textbox").fill("Piper");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await open(page);
  await expect(button(page, "Warm-ups")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Stretch puzzles").press("Enter");
  await button(page, "Twin beacons Explore").press("Enter");
  await expect(page.getByRole("heading", { name: "Twin beacons" })).toBeFocused();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await square(page, "a1").press("Enter");
  await square(page, "a8").press("Enter");
  await expect(button(page, "Show reply")).toBeFocused();
  await button(page, "Show reply").press("Enter");
  await expect(square(page, "a8")).toBeFocused();
  await button(page, "Get a hint").tap();
  await expect(button(page, "Show me")).toBeVisible();
  await button(page, "Pause puzzle").tap();
  await expect(button(page, "Resume Twin beacons")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await open(page);
  await button(page, "Resume Twin beacons").tap();
  await expect(square(page, "e8")).toHaveAccessibleName(/black rook/);
  await expect(page.getByText(/Example reply for Black/)).toBeVisible();
  await button(page, "Show me").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await square(page, "e1").tap();
  await square(page, "e8").tap();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].stars.awards).toHaveLength(0);
  await button(page, "Retry saving this action").press("Enter");
  await expect(page.getByRole("heading", { name: "Puzzle solved!" })).toBeFocused();
  await button(page, "Continue").tap();
  await expect(button(page, "Resume Twin beacons")).toHaveCount(0);
  await button(page, "Stretch puzzles").tap();
  await expect(button(page, "Twin beacons Revisit")).toBeEnabled();
  await button(page, "Warm-ups").tap();
  await expect(button(page, "Twin beacons Revisit")).toHaveCount(0);
  await button(page, "Back to Adventure").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.map(e => [e.diagnostic, e.assistance])).toEqual([["progress", "independent"], ["solved", "demonstrated"]]);
  expect(profile.stars.awards.map(a => a.reason)).toEqual(["completion", "challenge"]);
  expect(profile.journey.cursor).toBe(0);
});

test("SQ-25 AC-01/03: caregiver can inspect a recommendation, decline it or pause play for one explorer", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const state = [
    ["02", "d4e5"], ["06", "a6a7"], ["10", "e5g4"], ["14", "b5a6"], ["18", "c4b5"],
  ].reduce((s, [id, mastersMove], i) => play(s, `masters-${id}`, i < 3 ? visit : returning, {
    mastersMove, assistance: i === 1 ? "hinted" : "independent",
  }), explorer());
  await page.evaluate(seedProgress, state);
  await page.reload();
  await settings(page);
  const reason = page.locator("summary").filter({ hasText: "Saving a piece: Try a stretch puzzle" });
  await expect(reason).toContainText("4 of 5 independent, 2 days");
  await reason.press("Enter");
  await page.getByRole("button", { name: /New layout after A close call/ }).first().tap();
  await expect(page.getByRole("heading", { name: "Skill journal entry" })).toBeFocused();
  await open(page);
  // A thicket of paths links to the assisted example, Among tall pines to an independent one.
  await expect(button(page, "Try Among tall pines")).toBeEnabled();
  await button(page, "Not now").press("Enter");
  await expect(button(page, "Try Among tall pines")).toHaveCount(0);
  await expect.soft(button(page, "Warm-ups")).toBeFocused();
  await expect(button(page, "Warm-ups")).toHaveAttribute("aria-pressed", "true");
  await button(page, "See guided patterns").press("Enter");
  await expect(page.getByRole("region", { name: "Activities in Pattern Academy" })
    .getByRole("heading", { name: "Pattern Academy" })).toBeFocused();
  await settings(page);
  await button(page, "Pause play").tap();
  await expect(page.getByText("Play paused.", { exact: true })).toBeVisible();
  await open(page);
  await button(page, "Stretch puzzles").tap();
  await expect(button(page, "A thicket of paths Explore")).toBeDisabled();
  await button(page, "Switch profile: Scout").tap();
  await page.getByRole("textbox").fill("Fern");
  await page.getByTestId("create-profile").tap();
  await open(page);
  await expect(page.getByText(/Try a stretch puzzle:/)).toHaveCount(0);
  await button(page, "The green patch Explore").tap();
  await expect(page.getByRole("group", { name: "Chessboard, Black-facing" })).toBeVisible();
  await square(page, "c6").tap();
  await square(page, "e5").tap();
  await expect(page.getByRole("heading", { name: "Puzzle solved!" })).toBeFocused();
  const [scout, fern] = (await page.evaluate(readProgress)).profiles;
  expect(scout.history).toEqual(state.profiles[0].history);
  expect(fern.completed).toEqual({ "masters-04": "independent" });
});

for (const change of ["nickname", "help", "finish"] as const) {
  test(`AC-03: read latest after a second tab changes ${change} during a line`, async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("textbox").fill("Fern");
    await page.getByTestId("create-profile").tap();
    await open(page);
    await button(page, "Stretch puzzles").tap();
    await button(page, "Twin beacons Explore").tap();
    await square(page, "a1").tap();
    await square(page, "a8").tap();
    await button(page, "Show reply").tap();
    const other = await context.newPage();
    await other.goto("/");
    if (change === "nickname") {
      await settings(other);
      await other.getByLabel("Nickname", { exact: true }).fill("Moss");
      await button(other, "Save explorer details").tap();
      await expect(button(other, "Switch profile: Moss")).toBeVisible();
    } else {
      await open(other);
      await button(other, "Resume Twin beacons").tap();
      if (change === "help") {
        await button(other, "Get a hint").tap();
        await expect(button(other, "Show me")).toBeVisible();
      } else {
        await square(other, "a8").tap();
        await square(other, "e8").tap();
        await expect(button(other, "Continue")).toBeVisible();
      }
    }
    const latest = await other.evaluate(readProgress);
    await square(page, "e1").tap();
    const attemptId = await page.evaluate(() => {
      const id = "ef890311-2d95-4916-9ac5-8d56f8751286";
      const randomUUID = crypto.randomUUID.bind(crypto);
      crypto.randomUUID = (): typeof id => { crypto.randomUUID = randomUUID; return id; };
      return id;
    });
    await square(page, "e8").tap();
    await expect(page.getByText(/Change not saved\. Another tab/)).toBeVisible();
    await expect(button(page, "Retry saving this action")).toBeVisible();
    await button(page, "Read latest saved progress").tap();
    if (change !== "nickname") {
      await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
      await expect(button(page, "Retry saving this action")).toHaveCount(0);
      expect(await page.evaluate(readProgress)).toEqual(latest);
      return;
    }
    await expect(button(page, "Switch profile: Moss")).toBeVisible();
    await button(page, "Retry saving this action").tap();
    await expect(page.getByRole("heading", { name: "Puzzle solved!" })).toBeFocused();
    const [profile] = (await page.evaluate(readProgress)).profiles;
    expect(profile.name).toBe("Moss");
    expect(profile.history.map(e => e.mastersMove)).toEqual(["a1a8", "e1e8"]);
    expect(profile.history[1].id).toBe(attemptId);
    expect(profile.stars.awards.filter(a => a.reason === "completion")).toHaveLength(1);
  });
}
