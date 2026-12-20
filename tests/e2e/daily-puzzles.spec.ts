import { expect, test } from "@playwright/test";
import { createProfile, emptyState, exportBackup, starsFor, type LearningState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";

test.use({ timezoneId: "UTC" });

test("SQ-13 AC-02: puzzles save separately, resume offline, retry a failed write, and replay without credit", async ({ page, context }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const square = (name: string) => page.getByTestId(`square-${name}`);
  const status = (count: number) => page.getByText(new RegExp(`^${count} of 3 solved`));
  const openPuzzles = () => openPractice(page, "Daily Puzzles");
  await page.goto("/");
  await page.getByRole("textbox").fill("Juniper");
  await page.getByTestId("create-profile").click();
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline play", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  const original = (await page.evaluate(readProgress)).profiles[0];
  await openPuzzles();
  await expect(status(0)).toBeVisible();
  const boards = page.getByRole("complementary").filter({ has: page.getByRole("heading", { name: "Three boards" }) }).getByRole("listitem");
  await expect(boards).toHaveText([/Board practice.*Up next/, /Board practice.*Ahead/, /Board practice.*Ahead/]);
  await expect(boards.nth(0)).toHaveAttribute("aria-current", "step");
  await button("Start puzzles").click();
  await square("d4").click();
  await button("Next puzzle").click();
  await button("Get a hint").click();
  await expect(page.getByText("A little hint:", { exact: true })).toBeVisible();
  await button("Back to Daily Puzzles").click();
  await expect(status(1)).toBeVisible();
  await expect(boards).toHaveText([/Board practice.*Solved/, /Board practice.*Up next/, /Board practice.*Ahead/]);
  await expect(boards.nth(1)).toHaveAttribute("aria-current", "step");

  await button("Switch profile: Juniper").click();
  await page.getByRole("textbox").fill("Fern");
  await page.getByTestId("create-profile").click();
  await openPuzzles();
  await expect(status(0)).toBeVisible();
  await button("Switch profile: Fern").click();
  await button("Juniper").click();
  await expect(button("Switch profile: Juniper")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await openPuzzles();
  await expect(status(1)).toBeVisible();
  await button("Resume puzzles").click();
  await expect(page.getByText("A little hint:", { exact: true })).toBeVisible();
  await square("b4").click();
  await button("Check selection").click();
  await button("Next puzzle").click();

  const before = await page.evaluate(readProgress);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: LearningState) {
      IDBObjectStore.prototype.put = put;
      document.body.dataset.failedId = value.profiles[0].history.at(-1)!.id;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await square("g7").click();
  await button("Check selection").click();
  await expect(page.getByRole("alert").filter({ hasText: "Change not saved" })).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
  const failedId = await page.locator("body").getAttribute("data-failed-id");
  await button("Retry saving this action").click();
  await button("Finish puzzles").click();
  await expect(status(3)).toBeVisible();
  await expect(boards).toHaveText([/Board practice.*Solved/, /Board practice.*Solved/, /Board practice.*Solved/]);
  await expect(page.locator('[aria-current="step"]')).toHaveCount(0);

  const after = await page.evaluate(readProgress);
  const [juniper, fern] = after.profiles;
  expect(juniper).toMatchObject({ adventure: original.adventure, journey: original.journey, vision: original.vision });
  expect(fern.history).toEqual([]);
  expect(fern.stars.awards).toEqual([]);
  expect(juniper.history).toHaveLength(3);
  expect(juniper.history.map(e => [e.puzzle?.position, e.assistance])).toEqual([[0, "demonstrated"], [1, "hinted"], [2, "independent"]]);
  expect(juniper.history[2].id).toBe(failedId);
  expect(juniper.stars.awards.filter(a => a.reason === "daily-set")).toEqual([
    { reason: "daily-set", subject: juniper.history[0].puzzle?.day, eventId: failedId },
  ]);
  expect(juniper.history[0].sessionId).not.toBe(juniper.history[1].sessionId);
  expect(juniper.history[1].sessionId).toBe(juniper.history[2].sessionId);

  await button("Replay puzzles").click();
  await square("d4").click();
  await button("Next puzzle").click();
  await square("b4").click();
  await button("Check selection").click();
  await button("Next puzzle").click();
  await square("g7").click();
  await button("Check selection").click();
  await button("Finish puzzles").click();
  await expect(status(3)).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(after);
});

test("SQ-13 AC-02: the first knight puzzle trophy follows a saved solve and never replays", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const trophy = page.getByRole("heading", { name: "Your first knight trophy!" });
  const square = (name: string) => page.getByTestId(`square-${name}`);
  const state = createProfile(emptyState(), "Linnet", "owl");
  const day = "2028-02-28";
  const profile = state.profiles[0];
  await page.goto("/");
  await page.evaluate(seedProgress, { ...state, profiles: [{ ...profile, puzzles: { [day]: {
    id: `puzzles:${day}:${profile.id}`, localDate: day, cursor: 0, solvedEventIds: [],
    steps: [
      { activityId: "square-01", contentVersion: 1, purpose: "starter" },
      { activityId: "knight-01", contentVersion: 1, purpose: "detective" },
      { activityId: "place-01", contentVersion: 1, purpose: "starter" },
    ],
  } } }] });
  await page.reload();
  await openPractice(page, "Daily Puzzles");
  await button("Start puzzles").click();
  await square("d4").click();
  await button("Next puzzle").click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await square("d4").click();
  await square("e6").click();
  await expect(page.getByRole("alert").filter({ hasText: "Change not saved" })).toBeVisible();
  await expect(trophy).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0].completed["knight-01"]).toBeUndefined();
  await button("Retry saving this action").click();
  await expect(trophy).toBeVisible();
  await button("Next puzzle").click();
  await square("b4").click();
  await button("Check selection").click();
  await button("Finish puzzles").click();
  const completed = await page.evaluate(readProgress);
  await button("Replay puzzles").click();
  await square("d4").click();
  await button("Next puzzle").click();
  await square("d4").click();
  await square("e6").click();
  await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  await expect(trophy).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(completed);
});

test("SQ-13 AC-02 / SQ-34 AC-02: keyboard focus follows rollover without replacing an unfinished set", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const time = new Date("2028-02-28T12:00:00Z");
  await page.clock.install({ time });
  await page.goto("/");
  await page.getByRole("textbox").fill("Robin");
  await page.getByTestId("create-profile").click();
  await openPractice(page, "Daily Puzzles");
  await button("Start puzzles").click();
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await button("Back to Daily Puzzles").press("Enter");
  const heading = page.getByRole("heading", { name: "Daily Puzzles", exact: true });
  await expect(heading).toBeFocused();
  await expect(page.getByText("This is your saved set from another day. Finish it at your own pace.")).toBeVisible();
  await expect(button("Open today’s puzzle set")).toHaveCount(0);
  await button("Start puzzles").press("Enter");
  await page.clock.setSystemTime(time);
  for (const [square, next] of [["d4", "Next puzzle"], ["b4", "Next puzzle"], ["g7", "Finish puzzles"]]) {
    await page.getByTestId(`square-${square}`).click();
    if (square !== "d4") await button("Check selection").click();
    await button(next).click();
  }
  await expect(button("Replay puzzles")).toBeVisible();
  await expect(button("Open today’s puzzle set")).toHaveCount(0);
  const before = await page.evaluate(readProgress);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(button("Open today’s puzzle set")).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
  await page.clock.setSystemTime(time);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(button("Open today’s puzzle set")).toHaveCount(0);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  const openToday = button("Open today’s puzzle set");
  await expect(openToday).toBeVisible();
  await openToday.press("Enter");
  await expect(button("Start puzzles")).toBeVisible();
  await expect(heading).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Start puzzles")).toBeFocused();
  const updated = await page.evaluate(readProgress);
  expect(updated.profiles[0].puzzles?.["2028-02-28"]).toEqual(before.profiles[0].puzzles?.["2028-02-28"]);
  expect(updated.profiles[0].puzzles?.["2028-02-29"]?.cursor).toBe(0);
});

for (const help of ["hinted", "demonstrated", "unrelated"] as const) test(`SQ-34 AC-04: reading latest reconciles ${help} changes before a conflicting Daily solve`, async ({ page, context }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const day = "2028-02-28";
  await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
  await page.goto("/");
  await page.getByRole("textbox").fill("Robin");
  await page.getByTestId("create-profile").click();
  await openPractice(page, "Daily Puzzles");
  await button("Start puzzles").click();
  await page.getByTestId("square-d4").click();
  await button("Next puzzle").click();
  if (help === "demonstrated") {
    await button("Get a hint").click();
    await expect(page.getByText("A little hint:", { exact: true })).toBeVisible();
  }

  const other = await context.newPage();
  const otherButton = (name: string) => other.getByRole("button", { name, exact: true });
  await other.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
  await other.goto("/");
  if (help === "unrelated") {
    await otherButton("Grown-ups").click();
    await other.getByLabel("What is 3 plus 4?").fill("7");
    await otherButton("Open grown-up settings").click();
    await other.getByLabel("Nickname", { exact: true }).fill("Later Robin");
    await otherButton("Save explorer details").click();
    await expect(other.getByRole("heading", { name: "Settings for Later Robin" })).toBeVisible();
  } else {
    await openPractice(other, "Daily Puzzles");
    await otherButton("Resume puzzles").click();
    await otherButton(help === "hinted" ? "Get a hint" : "Show me").click();
    await expect.poll(async () => (await other.evaluate(readProgress)).profiles[0].puzzles?.[day]?.pendingHelp).toBe(help);
  }

  const before = await other.evaluate(readProgress);
  const retry = button("Retry saving this action");
  const solve = async () => {
    await page.getByTestId("square-b4").click();
    await button("Check selection").click();
  };
  await solve();
  await expect(retry).toBeVisible();
  await button("Read latest saved progress").click();
  if (help === "unrelated") {
    await expect(retry).toBeEnabled();
    await retry.click();
  } else {
    await expect(page.getByText(help === "hinted" ? "A little hint:" : "Let’s look together:", { exact: true })).toBeVisible();
    await expect(retry).toHaveCount(0);
    expect(await page.evaluate(readProgress)).toEqual(before);
    await solve();
  }
  await expect(button("Next puzzle")).toBeVisible();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.slice(1)).toMatchObject([{ assistance: help === "unrelated" ? "independent" : help,
    outcome: "completed", puzzle: { day, position: 1 } }]);
  expect(starsFor(profile, day).lifetime - starsFor(before.profiles[0], day).lifetime).toBe(help === "unrelated" ? 10 : 5);
  expect(profile.puzzles?.[day]?.solvedEventIds).toEqual(profile.history.map(event => event.id));
});

test("SQ-34 AC-04: a conflicted Daily Vision Lab board shows the saved example before answering again", async ({ page, context }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const day = "2028-02-28";
  const noon = new Date(`${day}T12:00:00Z`);
  const initial = createProfile(emptyState(), "Robin", "owl");
  const profile = initial.profiles[0];
  await page.clock.setFixedTime(noon);
  await page.goto("/");
  await page.evaluate(seedProgress, { ...initial, profiles: [{ ...profile, puzzles: { [day]: {
    id: `puzzles:${day}:${profile.id}`, localDate: day, cursor: 0, solvedEventIds: [],
    steps: [
      { activityId: "square-01", contentVersion: 1, purpose: "starter" },
      { activityId: "vision-lab-rebuild-02", contentVersion: 1, purpose: "detective" },
      { activityId: "place-02", contentVersion: 1, purpose: "starter" },
    ],
  } } }] });
  await page.reload();
  await expect(button("Switch profile: Robin")).toBeVisible();
  await openPractice(page, "Daily Puzzles");
  await button("Start puzzles").click();
  await page.getByTestId("square-d4").click();
  await button("Next puzzle").click();
  await button("Look at the board").click();
  await button("Hide the board").click();
  await button("Get a hint").click();
  await expect(button("Show me")).toBeVisible();

  const other = await context.newPage();
  const otherButton = (name: string) => other.getByRole("button", { name, exact: true });
  await other.clock.setFixedTime(noon);
  await other.goto("/");
  await openPractice(other, "Daily Puzzles");
  await otherButton("Resume puzzles").click();
  await otherButton("Look at the board").click();
  await otherButton("Hide the board").click();
  await otherButton("Show me").click();
  await expect(other.getByRole("heading", { name: "Look together" })).toBeVisible();
  const before = await other.evaluate(readProgress);
  expect(before.profiles[0].puzzles?.[day]?.pendingHelp).toBe("demonstrated");

  const bishopSquare = page.getByTestId("square-c3");
  const knightSquare = page.getByTestId("square-e5");
  const solve = async () => {
    await button("White bishop").click();
    await bishopSquare.click();
    await button("Black knight").click();
    await knightSquare.click();
    await button("Check answer").click();
  };
  await solve();
  const retry = button("Retry saving this action");
  await expect(retry).toBeVisible();
  await button("Read latest saved progress").click();
  await expect(page.getByRole("heading", { name: "Look together" })).toBeFocused();
  await expect(bishopSquare).toHaveAccessibleName(/white bishop/);
  await expect(knightSquare).toHaveAccessibleName(/black knight/);
  await expect(retry).toHaveCount(0);
  await expect(button("Check answer")).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(before);
  await button("Try the board").click();
  await expect(bishopSquare).toHaveAccessibleName(/^c3, (light|dark) square$/);
  await solve();
  await expect(button("Next puzzle")).toBeVisible();
  const after = await page.evaluate(readProgress);
  const [updated] = after.profiles;
  expect(after.revision).toBe(before.revision + 1);
  expect(updated.history.slice(1)).toMatchObject([{ assistance: "demonstrated",
    outcome: "completed", puzzle: { day, position: 1 } }]);
  expect(starsFor(updated, day).lifetime - starsFor(before.profiles[0], day).lifetime).toBe(5);
  expect(updated.puzzles?.[day]?.solvedEventIds).toEqual(updated.history.map(event => event.id));
});

for (const replacement of ["reset", "restore"] as const) test(`SQ-13 AC-02 / SQ-34 AC-04: reading latest discards a pending puzzle solve after another tab performs a ${replacement}`, async ({ page, context }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await page.getByRole("textbox").fill("Kestrel");
  await page.getByTestId("create-profile").click();
  await openPractice(page, "Daily Puzzles");
  await expect(button("Start puzzles")).toBeVisible();
  const before = await page.evaluate(readProgress);
  await button("Start puzzles").click();

  const other = await context.newPage();
  const otherButton = (name: string) => other.getByRole("button", { name, exact: true });
  await other.goto("/");
  await otherButton("Grown-ups").click();
  await other.getByLabel("What is 3 plus 4?").fill("7");
  await otherButton("Open grown-up settings").click();
  if (replacement === "reset") {
    await otherButton("Reset learning progress").click();
    await otherButton("Confirm reset").click();
  } else {
    await other.getByLabel("Nickname", { exact: true }).fill("Later Kestrel");
    await otherButton("Save explorer details").click();
    await expect(other.getByRole("heading", { name: "Settings for Later Kestrel" })).toBeVisible();
    await other.getByLabel("Select backup to restore").setInputFiles({
      name: "earlier-explorers.json", mimeType: "application/json", buffer: Buffer.from(exportBackup(before)),
    });
    await otherButton("Confirm replace all").click();
    await otherButton("Kestrel").click();
  }
  await openPractice(other, "Daily Puzzles");
  await expect(otherButton("Start puzzles")).toBeVisible();
  const recreated = await other.evaluate(readProgress);
  expect(recreated.profiles[0].puzzles).toEqual(before.profiles[0].puzzles);

  await page.getByTestId("square-d4").click();
  await expect(button("Retry saving this action")).toBeVisible();
  await button("Read latest saved progress").click();
  await expect(page.getByRole("heading", { name: "Daily Puzzles", exact: true })).toBeVisible();
  await expect(button("Retry saving this action")).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(recreated);
  await button("Start puzzles").click();
  await page.getByTestId("square-d4").click();
  await expect(button("Next puzzle")).toBeVisible();
  const { history } = (await page.evaluate(readProgress)).profiles[0];
  expect(history).toHaveLength(1);
  expect(history[0].puzzle?.position).toBe(0);
});
