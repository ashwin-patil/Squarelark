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

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-28T12:00:00Z"));
  await page.goto("/");
  await page.getByRole("textbox").fill("Forest scout");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
});

test("SQ-20 AC-03: a jump cannot be blocked; retry, remember help, then recall another board", async ({ page }) => {
  await openBoard(page, "King Rescue", "The jumping visitor");
  await square(page, "d5").tap();
  await square(page, "e2").press("Enter");
  await square(page, "d3").press("Enter");
  await expect(page.getByText(/knight jumps/i)).toBeVisible();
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
  await move(page, "a1", "c1");
  await expect(success(page)).toBeVisible();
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
  await expect(page.getByText(/pawn shelter/i)).toBeVisible();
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
  await move(page, "e1", "d1");
  await expect(success(page)).toBeVisible();
  const [after] = (await page.evaluate(readProgress)).profiles;
  expect(after.history.map(e => e.assistance)).toEqual(["independent", "independent"]);
  expect(after.stars.awards).toEqual(before.stars.awards);
  expect(after.stars.awards.filter(a => a.subject === "defense-crossroads@1").map(a => a.reason)).toEqual(["completion", "independent"]);
});
