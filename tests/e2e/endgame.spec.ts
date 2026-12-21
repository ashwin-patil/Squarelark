import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const success = (page: Page) => page.getByRole("heading", { name: "Endgame explored!" });
const card = (page: Page, title: string) => button(page, `${title} Explore`);

async function valley(page: Page) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Endgame Valley/ }).tap();
  await expect(page.getByRole("heading", { name: "Endgame Playground" })).toBeVisible();
}
async function move(page: Page, from: string, to: string) {
  await square(page, from).tap();
  await square(page, to).tap();
}
async function create(page: Page, name: string) {
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-28T12:00:00Z"));
  await page.goto("/");
  await create(page, "Valley scout");
});

test("SQ-24 AC-02: all 18 boards stay in lesson order without Map.groupBy", async ({ page }) => {
  expect(await page.evaluate(() => Reflect.deleteProperty(Map, "groupBy"))).toBe(true);
  await valley(page);
  const boards = page.getByRole("region", { name: "Activities in Endgame Valley" }).getByRole("button");
  const titles = [
    "Walk with a friend", "A new neighbor", "Catch the runner", "Cut across",
    "A bigger hat", "Leave a door open", "Guard the finish", "Lead the way",
    "Two tall towers", "A sideways ladder", "A smaller box", "One little gap",
    "A corner hug", "Catch in a net", "Face to face", "Across the path",
    "One last fence", "Along the edge",
  ];
  await expect(boards).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) {
    await expect(boards.nth(index)).toHaveAccessibleName(`${title} Explore`);
    await expect(boards.nth(index)).toBeEnabled();
  }
  await boards.last().tap();
  await expect(page.getByRole("heading", { name: "Along the edge" })).toBeFocused();
});

test("SQ-24 AC-02: stop narration or interrupt it with the first board input without an attempt", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperties(window, {
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      speechSynthesis: { value: {
        getVoices: () => [{ lang: "en-US", localService: true }],
        speak: (utterance: SpeechSynthesisUtterance) => Reflect.set(window, "endgameSpeech", utterance.text),
        cancel: () => Reflect.set(window, "endgameSpeech", "stopped"),
      } },
    });
  });
  const speech = () => page.evaluate(() => Reflect.get(window, "endgameSpeech"));
  await valley(page);
  await card(page, "Catch the runner").tap();
  await button(page, "Listen").press("Enter");
  expect(await speech()).toContain("catch the pawn");
  await expect(button(page, "Stop audio")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Listen")).toBeFocused();
  expect(await speech()).toBe("stopped");
  await page.keyboard.press("Enter");
  expect(await speech()).toContain("catch the pawn");
  await square(page, "d4").tap();
  await expect(square(page, "d4")).toHaveAccessibleName(/selected/);
  await expect(button(page, "Listen")).toBeVisible();
  expect(await speech()).toBe("stopped");
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
});

async function keys(page: Page, ...sequence: string[]) {
  for (const key of sequence) await page.keyboard.press(key);
}

test("SQ-24 AC-02: keyboard Cancel returns to the pawn without submitting a promotion", async ({ page }) => {
  await valley(page);
  await card(page, "Lead the way").tap();
  await expect(page.getByRole("heading", { name: "Lead the way" })).toBeFocused();
  await keys(page, "Tab", "Tab", "ArrowRight", "ArrowRight", "ArrowDown");
  await expect(square(page, "f2")).toBeFocused();
  await keys(page, "Enter", "ArrowUp", "Enter");
  await expect(page.getByRole("group", { name: "Choose promotion" }).getByRole("button").first()).toBeFocused();
  await keys(page, "Tab", "Tab", "Tab", "Tab");
  await expect(button(page, "Cancel")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(square(page, "f2")).toBeFocused();
  await expect(square(page, "f2")).not.toHaveAccessibleName(/selected/);
  await keys(page, "ArrowRight", "ArrowDown");
  await expect(square(page, "e3")).toBeFocused();
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
});

test("SQ-24 AC-02: keyboard Show reply hands the turn back to the board for the capture", async ({ page }) => {
  await valley(page);
  await card(page, "Catch the runner").tap();
  await expect(page.getByRole("heading", { name: "Catch the runner" })).toBeFocused();
  await keys(page, "Tab", "Tab", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
  await expect(square(page, "d4")).toBeFocused();
  await keys(page, "Enter", "ArrowRight", "Enter");
  await expect(button(page, "Show reply")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(square(page, "e4")).toBeFocused();
  await keys(page, "Enter", "ArrowRight", "ArrowDown");
  await expect(square(page, "f3")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(success(page)).toBeFocused();
});

test("SQ-24 AC-02: catch a pawn, watch the reply, then recall the new board without arrows", async ({ page }) => {
  await valley(page);
  await card(page, "Catch the runner").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await move(page, "d4", "e4");
  await expect(button(page, "Show reply")).toBeFocused();
  await expect(square(page, "f4")).toHaveAccessibleName(/black pawn/);
  await expect(square(page, "e4")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(1);
  await button(page, "Show reply").tap();
  await expect(square(page, "f3")).toHaveAccessibleName(/black pawn/);
  await move(page, "e4", "f3");
  await expect(success(page)).toBeFocused();
  await expect(page.getByText(/only two kings.*draw/i)).toBeVisible();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.map(e => [e.diagnostic, e.assistance])).toEqual([["progress", "demonstrated"], ["solved", "demonstrated"]]);
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.reload();
  await button(page, "Practice").tap();
  await expect(page.getByText(/Try Cut across/)).toBeVisible();
  await button(page, "Quick Play").tap();
  await button(page, "Start activity").tap();
  await expect(page.getByRole("group", { name: "Chessboard, Black-facing" })).toBeVisible();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await square(page, "e4").press("Enter");
  await square(page, "d4").press("Enter");
  await button(page, "Show reply").press("Enter");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await move(page, "d4", "c5");
  await expect(success(page)).toBeVisible();
  const [after] = (await page.evaluate(readProgress)).profiles;
  expect(after.history.at(-1)).toMatchObject({ activityId: "endgame-run", diagnostic: "solved", assistance: "independent" });
  expect(after.practice?.completedEventIds).toEqual([after.history.at(-1)!.id]);
  expect(after.journey).toEqual(profile.journey);
});

test("SQ-24 AC-02: defend a promotion first, cancel freely and underpromote after the reply", async ({ page }) => {
  await valley(page);
  await card(page, "Lead the way").tap();
  await move(page, "f2", "f1");
  const promotions = page.getByRole("group", { name: "Choose promotion" });
  for (const name of ["Queen", "Rook", "Bishop", "Knight"]) await expect(promotions.getByRole("button", { name })).toBeVisible();
  await button(page, "Cancel").tap();
  await expect(square(page, "f2")).not.toHaveAccessibleName(/selected/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await move(page, "f2", "f1");
  await button(page, "Queen").tap();
  await expect(page.getByText(/other king can take/i)).toBeVisible();
  await expect(square(page, "f1").locator('[data-answer="wrong"]')).toBeVisible();
  await button(page, "Try again").tap();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await move(page, "e3", "e2");
  await expect(button(page, "Show reply")).toBeFocused();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await button(page, "Show reply").tap();
  await expect(square(page, "g3")).toHaveAccessibleName(/white king/);
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await move(page, "f2", "f1");
  await button(page, "Rook").tap();
  await expect(success(page)).toBeVisible();
  await expect(square(page, "f1")).toHaveAccessibleName(/black rook/);
  await expect(square(page, "f1").locator('[data-answer="correct"]')).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance]))
    .toEqual([["wrong-answer", "independent"], ["progress", "hinted"], ["solved", "hinted"]]);
});

test("SQ-24 AC-02: an accidental stalemate shows the draw, then a retry can give real mate", async ({ page }) => {
  await valley(page);
  await card(page, "A corner hug").tap();
  await move(page, "g5", "g6");
  await expect(page.getByText(/Stalemate! No check.*draw/)).toBeVisible();
  await expect(square(page, "g6")).toHaveAccessibleName(/white queen/);
  await expect(success(page)).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0].completed["endgame-corner"]).toBeUndefined();
  await button(page, "Try again").tap();
  await move(page, "g5", "g7");
  await expect(success(page)).toBeVisible();
  await expect(page.getByText(/Checkmate!.*win/)).toBeVisible();
  await expect(square(page, "h8")).toHaveAccessibleName(/black king/);
});

test("SQ-24 AC-02: help survives interruption only for this explorer; pause blocks play and offline ladders still work", async ({ page, context }) => {
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await valley(page);
  await card(page, "A sideways ladder").tap();
  await button(page, "Get a hint").tap();
  await button(page, "Show me").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await context.setOffline(true);
  await page.reload();
  await valley(page);
  await card(page, "A sideways ladder").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await button(page, "Switch profile: Valley scout").tap();
  await create(page, "Tower scout");
  async function settings() {
    await button(page, "Grown-ups").tap();
    await page.getByLabel("What is 3 plus 4?").fill("7");
    await button(page, "Open grown-up settings").tap();
  }
  await settings();
  await button(page, "Pause play").tap();
  await expect(page.getByText("Play paused.", { exact: true })).toBeVisible();
  await valley(page);
  await expect(card(page, "A sideways ladder")).toBeDisabled();
  await settings();
  await button(page, "Resume play").tap();
  await valley(page);
  await card(page, "A sideways ladder").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await move(page, "f2", "g2");
  await button(page, "Show reply").tap();
  await expect(square(page, "h6")).toHaveAccessibleName(/black king/);
  await move(page, "e1", "h1");
  await expect(page.getByText(/Checkmate!.*win/)).toBeVisible();
  const { profiles } = await page.evaluate(readProgress);
  const original = profiles.find(p => p.name === "Valley scout")!;
  expect(original.history).toHaveLength(0);
  expect(original.pendingHelp["endgame-wall"]).toBe("demonstrated");
  expect(profiles.find(p => p.name === "Tower scout")?.completed["endgame-wall"]).toBe("independent");
});

test("SQ-24 AC-02: retrying a failed save shows exactly one reply and no premature award", async ({ page }) => {
  await valley(page);
  await card(page, "Two tall towers").tap();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await move(page, "b5", "b7");
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(button(page, "Show reply")).toHaveCount(0);
  await expect(square(page, "b5")).toHaveAccessibleName(/white rook/);
  await button(page, "Retry saving this action").tap();
  await button(page, "Show reply").tap();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.map(e => e.diagnostic)).toEqual(["progress"]);
  expect(profile.completed["endgame-ladder"]).toBeUndefined();
  await move(page, "a6", "a8");
  await expect(success(page)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => e.diagnostic)).toEqual(["progress", "solved"]);
});

test("SQ-24 AC-02: shrinking the box saves the coaching before showing a draw and preserves the attempt", async ({ page }) => {
  await valley(page);
  await card(page, "One little gap").tap();
  for (const step of ["g7", "h7"]) await expect(square(page, step)).toHaveAccessibleName(/highlighted goal/);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let writes = 0;
    IDBObjectStore.prototype.put = function (value, key) {
      if (++writes === 2) {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("Storage full", "QuotaExceededError");
      }
      return put.call(this, value, key);
    };
  });
  await move(page, "f5", "g6");
  await expect(button(page, "Retry saving help")).toBeVisible();
  await expect(page.getByText(/Stalemate!/)).toHaveCount(0);
  await expect(square(page, "f5")).toHaveAccessibleName(/white king/);
  await button(page, "Retry saving help").tap();
  await expect(page.getByText(/Stalemate! No check.*draw/)).toBeVisible();
  await button(page, "Try again").tap();
  await move(page, "f5", "f6");
  await expect(page.getByText(/1 safe step/)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance]))
    .toEqual([["wrong-answer", "independent"], ["solved", "hinted"]]);
});
