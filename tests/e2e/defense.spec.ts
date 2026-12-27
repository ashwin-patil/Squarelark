import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const success = (page: Page) => page.getByRole("heading", { name: "Defense explored!" });

async function openBoard(page: Page, world: string, title: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(world) }).tap();
  await page.getByRole("region", { name: `Activities in ${world}` }).getByRole("button", { name: `${title} Explore` }).tap();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeFocused();
}

async function move(page: Page, from: string, to: string) {
  await square(page, from).tap();
  await square(page, to).tap();
}

async function expectAttack(page: Page, to: string) {
  const target = square(page, to);
  await expect(target).toHaveAccessibleName(/attacked/);
  await expect(target).not.toHaveAccessibleName(/highlighted goal/);
  const marker = page.getByTestId("error-marker");
  await expect(marker).toBeVisible();
  // White f8-f1 and Black c1-c8 both run down the sixth displayed file.
  await expect(marker).toHaveAttribute("transform", "translate(550 750)");
  await expect(page.getByTestId("pattern-arrow")).toHaveAttribute("d", /^M550 \d{2} L550 7\d{2}$/);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-28T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("textbox").fill("Forest scout");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
});

test("SQ-20 AC-03: a jump cannot be blocked; retry, remember help, then recall another board", async ({ page }) => {
  await openBoard(page, "King Rescue", "The jumping visitor");
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(0);
  await square(page, "d5").tap();
  await square(page, "e2").press("Enter");
  await square(page, "d3").press("Enter");
  await expect(page.getByText(/knight jumps/i)).toBeVisible();
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(1);
  await expect(square(page, "e2")).toHaveAccessibleName(/white bishop/);
  await page.reload();
  await openBoard(page, "King Rescue", "The jumping visitor");
  await button(page, "Show me").tap();
  await expect(page.getByText(/Try together:/)).toBeVisible();
  await move(page, "e2", "f3");
  await expect(success(page)).toBeFocused();
  const [first] = (await page.evaluate(readProgress)).profiles;
  expect(first.history.map(e => [e.diagnostic, e.assistance])).toEqual([["illegal-move", "independent"], ["solved", "demonstrated"]]);
  expect(first.stars.awards.filter(a => a.subject === "defense-knight@1").map(a => a.reason)).toEqual(["completion"]);
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.reload();
  await button(page, "Practice").tap();
  await expect(page.getByText(/Try Rescue at the crossroads/)).toBeVisible();
  await button(page, "Quick Play").tap();
  await button(page, "Start activity").tap();
  await move(page, "c3", "e5");
  await expect(success(page)).toBeVisible();
  const [next] = (await page.evaluate(readProgress)).profiles;
  expect(next.history.at(-1)).toMatchObject({ activityId: "defense-crossroads", diagnostic: "solved", assistance: "independent" });
  expect(next.practice?.completedEventIds).toEqual([next.history.at(-1)!.id]);
  expect(next.journey).toEqual(first.journey);
});

test("SQ-20 AC-03: distinguish a pinned helper from a legal defender", async ({ page }) => {
  await openBoard(page, "Guardian Forest", "A friend on the line");
  await move(page, "a1", "a3");
  await expect(page.getByText(/cannot take back/i)).toBeVisible();
  await expect(square(page, "a3").locator('[data-answer="wrong"]')).toBeVisible();
  await expect(page.locator(".error-path, .board-warning")).toHaveCount(0);
  await move(page, "a1", "c1");
  await expect(success(page)).toBeVisible();
  await expect(square(page, "c1").locator('[data-answer="correct"]')).toBeVisible();
  await expect(page.locator('[data-answer="wrong"]')).toHaveCount(0);
  await expect(page.getByText(/c1 can take back/i)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance]))
    .toEqual([["wrong-answer", "independent"], ["solved", "hinted"]]);
});

test("SQ-20 AC-03: explain the king's crossing square and distinguish a legal castle from good shelter", async ({ page }) => {
  await openBoard(page, "King Rescue", "Across the river");
  await move(page, "e1", "g1");
  await expect(page.getByText(/cross.*f1.*attacked/i)).toBeVisible();
  await button(page, "Cannot castle").tap();
  await expect(success(page)).toBeVisible();
  await button(page, "Continue").tap();
  await button(page, "Two doorways Explore").tap();
  await move(page, "e8", "c8");
  await expect(success(page)).toBeVisible();
  await expect(square(page, "c8")).toHaveAccessibleName(/black king/);
  await expect(square(page, "d8")).toHaveAccessibleName(/black rook/);
  await expect(square(page, "d8")).toHaveAccessibleName(/highlighted goal/);
  await expect(page.getByText(/pawn shelter/i)).toBeVisible();
});

test("SQ-20 AC-03: retry only a failed coaching write and recover the exact crossing clue", async ({ page }) => {
  await openBoard(page, "King Rescue", "Across the river");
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
  await move(page, "e1", "g1");
  await expect(page.getByText(/Help did not save/)).toBeVisible();
  const [before] = (await page.evaluate(readProgress)).profiles;
  expect(before.history).toMatchObject([{ diagnostic: "illegal-move", assistance: "independent" }]);
  await expect(page.getByText(/cross.*f1.*attacked/i)).toHaveCount(0);
  await expect(page.getByTestId("error-marker")).toHaveCount(0);
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(0);
  await expect(square(page, "f1")).not.toHaveAccessibleName(/attacked/);
  await expect(button(page, "Castle king side")).toBeDisabled();
  await button(page, "Retry saving help").tap();
  await expect(page.getByText(/cross.*f1.*attacked/i)).toBeVisible();
  await expectAttack(page, "f1");
  const [after] = (await page.evaluate(readProgress)).profiles;
  expect(after.history).toEqual(before.history);
  expect(after.pendingHelp["defense-cross"]).toBe("hinted");
  await button(page, "Cannot castle").tap();
  await expect(success(page)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance]))
    .toEqual([["illegal-move", "independent"], ["solved", "hinted"]]);
});

test("SQ-20 AC-03: mark the attacked landing on a Black-facing board only after coaching", async ({ page }) => {
  await openBoard(page, "King Rescue", "The landing place");
  await expect(square(page, "c8")).not.toHaveAccessibleName(/attacked/);
  await expect(page.getByTestId("error-marker")).toHaveCount(0);
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(0);
  await move(page, "e8", "c8");
  await expect(page.getByText(/land on c8.*attacked/i)).toBeVisible();
  await expectAttack(page, "c8");
  await expect(square(page, "e8")).toHaveAccessibleName(/black king/);
});

test("SQ-20 AC-03: guided play and recognizing mate do not require reading moves", async ({ page }) => {
  await openBoard(page, "King Rescue", "The rook's leap");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await button(page, "Castle king side").tap();
  await expect(success(page)).toBeVisible();
  await expect(square(page, "f1")).toHaveAccessibleName(/white rook/);
  await button(page, "Continue").tap();
  await button(page, "In the corner Explore").tap();
  await button(page, "No escape").tap();
  await expect(success(page)).toBeVisible();
  await expect(page.getByText(/Checkmate. There is no safe step/)).toBeVisible();
  await expect(square(page, "h1")).toHaveAccessibleName(/white king/);
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => e.assistance)).toEqual(["demonstrated", "independent"]);
});

test("SQ-20 AC-03: offline replay accepts a different escape without duplicating Stars", async ({ page, context }) => {
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  await openBoard(page, "King Rescue", "Rescue at the crossroads");
  await move(page, "a8", "e8");
  await expect(success(page)).toBeVisible();
  const [before] = (await page.evaluate(readProgress)).profiles;
  await button(page, "Continue").tap();
  await button(page, "Rescue at the crossroads Revisit").tap();
  await expect(square(page, "d1")).toHaveAccessibleName(/white king/);
  await expect(square(page, "d8")).toHaveAccessibleName(/black rook/);
  await move(page, "d1", "e1");
  await expect(success(page)).toBeVisible();
  const [after] = (await page.evaluate(readProgress)).profiles;
  expect(after.history.at(-1)?.question).toMatchObject({ activityId: "defense-crossroads", seed: 1 });
  expect(after.history.map(e => e.assistance)).toEqual(["independent", "independent"]);
  expect(after.stars.awards).toEqual(before.stars.awards);
  expect(after.stars.awards.filter(a => a.subject === "defense-crossroads@1").map(a => a.reason)).toEqual(["completion", "independent"]);
});

test("SQ-20 AC-03: a failed save does not reveal the answer or award an unsaved castle", async ({ page }) => {
  await openBoard(page, "King Rescue", "Two doorways");
  await button(page, "Get a hint").tap();
  await expect(button(page, "Show me")).toBeVisible();
  const failOneWrite = () => page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await failOneWrite();
  await button(page, "Show me").tap();
  await expect(page.getByText(/Help did not save.*Show me/)).toBeVisible();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await button(page, "Show me").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await failOneWrite();
  await button(page, "Castle king side").tap();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(square(page, "e8")).toHaveAccessibleName(/black king/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await button(page, "Retry saving this action").tap();
  await expect(success(page)).toBeFocused();
  await expect(square(page, "g8")).toHaveAccessibleName(/black king/);
  await expect(square(page, "f8")).toHaveAccessibleName(/black rook/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toMatchObject([{ diagnostic: "solved", assistance: "demonstrated" }]);
});
