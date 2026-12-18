import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const success = (page: Page) => page.getByRole("heading", { name: "Opening explored!" });
const activities = (page: Page) => page.getByRole("region", { name: "Activities in Opening Academy" });

async function openWorld(page: Page) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Opening Academy/ }).tap();
}

async function openCard(page: Page, title: string) {
  await activities(page).getByRole("button", { name: `${title} Explore`, exact: true }).tap();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeFocused();
}

async function move(page: Page, from: string, to: string) {
  await square(page, from).tap();
  await square(page, to).tap();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox").fill("Opening scout");
  await page.getByTestId("create-profile").tap();
  await expect(page.getByRole("heading", { name: "Your next stop" })).toBeVisible();
});

test("SQ-22 AC-02: setup cues and copied moves need no notation; review and replay stay guided", async ({ page }) => {
  await openWorld(page);
  await openCard(page, "Light on the right");
  await expect(square(page, "h1")).toHaveAccessibleName(/light square/);
  await expect(square(page, "a1")).toHaveAccessibleName(/dark square/);
  await square(page, "h1").tap();
  await expect(success(page)).toBeFocused();
  await button(page, "Continue").tap();
  await openCard(page, "Queen on her color");
  await square(page, "d1").press("Enter");
  await expect(square(page, "d1")).toHaveAccessibleName(/white queen/);
  await button(page, "Continue").tap();
  await openCard(page, "Who moves first?");
  await button(page, "White").tap();
  await expect(success(page)).toBeFocused();
  await button(page, "Continue").tap();
  await openCard(page, "Copy the Italian start");
  await expect(page.getByRole("heading", { name: "Copy the example" })).toBeVisible();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await expect(page.getByText("No moves yet.")).toBeHidden();
  await move(page, "d2", "d4");
  await expect(page.getByText(/legal, but this example/)).toBeVisible();
  await move(page, "e2", "e4");
  await expect(square(page, "e4")).toHaveAccessibleName(/white pawn/);
  await expect(square(page, "e7")).toHaveAccessibleName(/black pawn/);
  await button(page, "Watch Black reply").tap();
  await expect(square(page, "e5")).toHaveAccessibleName(/black pawn/);
  await move(page, "g1", "f3");
  await button(page, "Watch Black reply").tap();
  await move(page, "f1", "c4");
  await expect(success(page)).toBeFocused();
  await page.getByText("Move names (optional)", { exact: true }).tap();
  await expect(page.getByText("1. e4 e5 2. Nf3 Nc6 3. Bc4", { exact: true })).toBeVisible();
  await button(page, "Replay board").tap();
  await expect(square(page, "e2")).toHaveAccessibleName(/white pawn/);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  expect((await page.evaluate(readProgress)).profiles[0].history.filter(e => e.activityId === "opening-italian")
    .map(e => [e.diagnostic, e.assistance])).toEqual([["wrong-answer", "demonstrated"], ["solved", "demonstrated"]]);
});

test("SQ-22 AC-02: an unexpected reply calls for a new independent decision", async ({ page }) => {
  await openWorld(page);
  await openCard(page, "Black picks a different pawn");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await button(page, "Watch Black reply").tap();
  await expect(square(page, "c5")).toHaveAccessibleName(/black pawn/);
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(1);
  await move(page, "b1", "c3");
  await expect(success(page)).toBeFocused();
  await expect(page.getByText(/helps guard your pawn/)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.at(-1)).toMatchObject({
    activityId: "opening-different-reply", assistance: "independent", diagnostic: "solved",
  });
});

test("SQ-22 AC-02: Black sees the mate threat, gets saved help, and defends", async ({ page }) => {
  await openWorld(page);
  await openCard(page, "Stop the queen and bishop");
  await expect(page.getByRole("group", { name: "Chessboard, Black-facing" })).toBeVisible();
  await expect(square(page, "f7")).toHaveAccessibleName(/attacked square/);
  await expect(page.getByTestId("pattern-arrow")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /listen/i })).toBeVisible();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await move(page, "a7", "a6");
  await expect(page.getByText(/still team up for mate/)).toBeVisible();
  await expect(square(page, "a7")).toHaveAccessibleName(/black pawn/);
  await expect(success(page)).toHaveCount(0);
  await button(page, "Get a hint").tap();
  await expect(page.getByText(/Block the queen's slant/)).toBeVisible();
  await button(page, "Show me").tap();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await move(page, "d8", "e7");
  await expect(success(page)).toBeFocused();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance]))
    .toEqual([["wrong-answer", "independent"], ["solved", "demonstrated"]]);
});

test("SQ-22 AC-02: an uncued Black castle works offline; Read the Move remains separate", async ({ page, context }) => {
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline play", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  await openWorld(page);
  await openCard(page, "Tuck Black's king away");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await move(page, "e8", "g8");
  await expect(success(page)).toBeFocused();
  await expect(square(page, "g8")).toHaveAccessibleName(/black king/);
  await expect(square(page, "f8")).toHaveAccessibleName(/black rook/);
  await button(page, "Continue").tap();
  await openPractice(page, "Read the Move", "tap");
  await expect(page.getByRole("heading", { name: "Read the Move", exact: true })).toBeVisible();
  await page.reload();
  expect((await page.evaluate(readProgress)).profiles[0].history.at(-1)).toMatchObject({
    activityId: "opening-black-castle", assistance: "independent", diagnostic: "solved",
  });
});
