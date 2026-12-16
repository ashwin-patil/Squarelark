import { expect, test, type Page } from "@playwright/test";
import { openJournal, openPractice } from "../fixtures/navigation";
import type { LearningState } from "../../src/learning";
import { readProgress, saves, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a failed solve leaves only committed rook attempts until the same action is retried", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("create-profile").click();
  await openPractice(page, "Explore worlds");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).click();
  await page.getByRole("button", { name: /^Around the garden wall / }).click();
  const square = (name: string) => page.getByTestId(`square-${name}`);
  await square("a1").tap();
  await square("a4").tap();
  await expect(page.getByText(/doesn’t quite fit/)).toBeVisible();
  await button(page, "Get a hint").click();
  await expect(button(page, "Show me")).toBeVisible();
  await square("d1").press("Enter");
  await expect(page.getByText(/Moves: 1 of 3/)).toBeVisible();
  const before = await page.evaluate(readProgress);
  expect(before.profiles[0].history.map(e => [e.diagnostic, e.assistance])).toEqual([
    ["illegal-move", "independent"], ["progress", "hinted"],
  ]);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: LearningState) {
      IDBObjectStore.prototype.put = put;
      document.body.dataset.failedId = value.profiles[0].history.at(-1)!.id;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await square("d1").tap();
  await square("d4").tap();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  await expect(page.locator(".success")).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(before);
  const id = await page.locator("body").getAttribute("data-failed-id");
  await button(page, "Retry saving this action").click();
  await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  const { history, pendingHelp } = (await page.evaluate(readProgress)).profiles[0];
  expect(history).toEqual([...before.profiles[0].history, expect.objectContaining({
    id, activityId: "rook-01", outcome: "completed", diagnostic: "solved", assistance: "hinted",
  })]);
  expect(pendingHelp).toEqual({});
});

test("temporary notation completion does not promise a saved result", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
  });
  await page.goto("/");
  await page.getByTestId("create-profile").click();
  await openPractice(page, "Read the Move");
  await button(page, "Continue: A pawn called e4").click();
  await page.getByTestId("square-e2").tap();
  await page.getByTestId("square-e4").tap();
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  await expect(page.getByText("Temporary play — not saved.", { exact: true })).toBeVisible();
  await expect(page.locator(".success")).not.toContainText(/saved/i);
});

test("a returning explorer can page through the whole v4 journal after migration", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await page.evaluate(seedProgress, saves.replayed);
  await page.reload();
  await openJournal(page);
  const entries = page.locator(".history-list li");
  await expect(entries).toHaveCount(20);
  await button(page, "Show more entries").click();
  await expect(entries).toHaveCount(40);
  await button(page, "Show more entries").click();
  await expect(entries).toHaveCount(saves.replayed.profiles[1].history.length);
  await expect(entries.last()).toContainText("Saved file-01");
  await expect(button(page, "Show more entries")).toHaveCount(0);
});
