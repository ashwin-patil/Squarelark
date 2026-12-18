import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";
import type { LearningState } from "../../src/learning";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const plan = (page: Page, label: string) => page.getByRole("group", { name: "Two plans" }).getByRole("button", { name: new RegExp(label) });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const success = (page: Page) => page.getByRole("heading", { name: "Plan explored!" });

async function world(page: Page, name: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(name) }).tap();
}

async function settings(page: Page) {
  await button(page, "Grown-ups").tap();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").tap();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-28T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("textbox").fill("Plan scout");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
});

test("SQ-23 AC-02: compare both plans, reveal one reply at a time, then choose on a fresh board by keyboard", async ({ page }) => {
  await world(page, "Thinking Island");
  await button(page, "Room to hop Explore").tap();
  await expect(page.getByRole("heading", { name: "Room to hop" })).toBeFocused();
  await plan(page, "toward the middle").press("Enter");
  await button(page, "Preview this plan").press("Enter");
  await expect(square(page, "d5")).toHaveAccessibleName(/white knight/);
  await expect(square(page, "h7")).toHaveAccessibleName(/black pawn/);
  await expect(page.getByRole("heading", { name: "Black to move" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Chessboard, White-facing" })).toBeVisible();
  await expect(page.getByText(/What might they do next/)).toBeFocused();
  await button(page, "See their reply").press("Enter");
  await expect(page.getByRole("heading", { name: "After their reply" })).toBeVisible();
  await expect(square(page, "h6")).toHaveAccessibleName(/black pawn/);
  await expect(page.getByText(/seven places/)).toBeVisible();
  await button(page, "Choose again").press("Enter");
  await expect(plan(page, "toward the middle")).toBeFocused();
  await expect(square(page, "c3")).toHaveAccessibleName(/white knight/);
  await page.keyboard.press("Tab");
  await expect(plan(page, "to the edge")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Preview this plan").press("Enter");
  await expect(square(page, "a2")).toHaveAccessibleName(/white knight/);
  await button(page, "See their reply").press("Enter");
  await expect(page.getByText(/three places/)).toBeVisible();
  await button(page, "Choose again").press("Enter");
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await plan(page, "toward the middle").press("Enter");
  await button(page, "Choose this plan").press("Enter");
  await expect(success(page)).toBeFocused();
  await button(page, "Try a new board").press("Enter");
  await expect(page.getByRole("heading", { name: "Watch the middle" })).toBeFocused();
  await expect(square(page, "g3")).toHaveAccessibleName(/white knight/);
  await expect(page.getByText(/One possible reply/)).toHaveCount(0);
  await plan(page, "to the edge").press("Enter");
  await button(page, "Choose this plan").press("Enter");
  await expect(success(page)).toBeFocused();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.activityId, e.assistance])).toEqual([
    ["strategy-knight-room", "demonstrated"], ["strategy-knight-room-apply", "independent"],
  ]);
});

test("SQ-23 AC-02: pause blocks atlas entry; recall offers a new layout and a preview stays assisted after reopening", async ({ page }) => {
  await settings(page);
  await button(page, "Pause play").tap();
  await expect(page.getByText("Play paused.", { exact: true })).toBeVisible();
  await world(page, "Strategy Kingdom");
  await expect(button(page, "Open the window Explore")).toBeDisabled();
  await settings(page);
  await button(page, "Resume play").tap();
  await world(page, "Strategy Kingdom");
  await button(page, "Open the window Explore").tap();
  await plan(page, "by the bishop").tap();
  await button(page, "Choose this plan").tap();
  await expect(success(page)).toBeVisible();
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.reload();
  await button(page, "Practice").tap();
  await expect(page.getByText(/Try Find the other window/)).toBeVisible();
  await button(page, "Quick Play").tap();
  await button(page, "Start activity").tap();
  await expect(page.getByRole("heading", { name: "Find the other window" })).toBeVisible();
  await plan(page, "on e7").tap();
  await button(page, "Preview this plan").press("Enter");
  await expect(page.getByRole("heading", { name: "White to move" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Chessboard, Black-facing" })).toBeVisible();
  await button(page, "See their reply").press("Enter");
  await expect(page.getByText(/bishop has a path/)).toBeVisible();
  await button(page, "Back to Practice Playground").tap();
  await button(page, "Start activity").tap();
  await expect(page.getByText(/One possible reply/)).toHaveCount(0);
  await plan(page, "on e7").tap();
  await button(page, "Choose this plan").tap();
  await expect(success(page)).toBeVisible();
  const [learner] = (await page.evaluate(readProgress)).profiles;
  expect(learner.history.at(-1)).toMatchObject({ activityId: "strategy-bishop-room-apply", diagnostic: "solved", assistance: "demonstrated" });
  expect(learner.practice?.completedEventIds).toEqual([learner.history.at(-1)!.id]);
});

test("SQ-23 AC-02: a failed clue write reveals nothing; a retried miss stays assisted after reopening", async ({ page }) => {
  await world(page, "Thinking Island");
  await button(page, "Watch the middle Explore").tap();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: LearningState, key) {
      const learner = value.profiles[0];
      if (learner.pendingHelp["strategy-knight-room-apply"] === "hinted") {
        IDBObjectStore.prototype.put = put;
        document.body.dataset.failedId = learner.history.at(-1)!.id;
        throw new DOMException("Storage full", "QuotaExceededError");
      }
      return put.call(this, value, key);
    };
  });
  await plan(page, "toward the middle").tap();
  await button(page, "Choose this plan").tap();
  await expect(page.getByText("Your last action has not been saved. The board is waiting.")).toBeVisible();
  await expect(page.getByText(/Choose the other plan/)).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await expect(button(page, "Back to worlds")).toBeEnabled();
  const id = await page.locator("body").getAttribute("data-failed-id");
  await button(page, "Retry saving this action").tap();
  await expect(page.getByText(/Choose the other plan/)).toBeVisible();
  const [missed] = (await page.evaluate(readProgress)).profiles;
  expect(missed.history).toMatchObject([{ id, diagnostic: "wrong-answer", assistance: "independent" }]);
  expect(missed.pendingHelp["strategy-knight-room-apply"]).toBe("hinted");
  await button(page, "Back to worlds").tap();
  await world(page, "Thinking Island");
  await button(page, "Watch the middle Explore").tap();
  await plan(page, "to the edge").tap();
  await button(page, "Choose this plan").tap();
  await expect(success(page)).toBeVisible();
  const [learner] = (await page.evaluate(readProgress)).profiles;
  expect(learner.history).toMatchObject([
    { id, diagnostic: "wrong-answer", assistance: "independent" },
    { diagnostic: "solved", assistance: "hinted" },
  ]);
  expect(learner.stars.awards.filter(award => award.subject === "strategy-knight-room-apply@1").map(award => award.reason)).toEqual(["completion"]);
});
