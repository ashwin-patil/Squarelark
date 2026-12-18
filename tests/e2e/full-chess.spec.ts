import { expect, test, type Page } from "@playwright/test";
import { createProfile, emptyState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);
const yourTurn = (page: Page) => page.getByRole("status").filter({ hasText: /Your turn/ });
const league = "Play: Mini Chess League";

async function open(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const state = createProfile(createProfile(emptyState(), "Leaf", "fox"), "Sky", "frog");
  state.profiles[0].settings.paused = true;
  await page.evaluate(seedProgress, state);
  await page.reload();
  await openPractice(page, league, "tap");
}

async function start(page: Page, stage: number, side: string, level = "Friendly") {
  await page.getByRole("button", { name: new RegExp(`^${stage}\\. `) }).tap();
  await expect(page.getByText(/switching profiles.*starts fresh/)).toBeVisible();
  await button(page, side).tap();
  await button(page, level).tap();
  await button(page, "Start game").tap();
  await expect(page.getByRole("group", { name: `Chessboard, ${side}-facing` })).toBeVisible();
}

async function move(page: Page, from: string, to: string) {
  await expect(yourTurn(page)).toBeVisible();
  await square(page, from).tap();
  await square(page, to).tap();
  await expect(square(page, from)).not.toHaveAccessibleName(/white pawn|black pawn/);
}

for (const side of ["White", "Black"]) {
  test(`SQ-27 AC-03: ${side} opening stops at four, continues in place, then exits deliberately`, async ({ page }) => {
    await open(page);
    const before = await page.evaluate(readProgress);
    await start(page, 8, side, "Think ahead");
    await expect(yourTurn(page)).toContainText(`${side} to move`);
    await expect(page.getByText(/Watch the center/)).toBeVisible();
    await expect(button(page, "Pause")).toBeInViewport();
    await expect(button(page, "Done")).toBeInViewport();
    await expect(page.locator(".board")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const [from, to] = side === "White" ? ["2", "3"] : ["7", "6"];
    for (const file of "abcd") await move(page, file + from, file + to);
    await expect(button(page, "Continue with help")).toBeFocused();
    await expect(page.getByText(/not a win/)).toBeVisible();
    await button(page, "Continue with help").tap();
    await expect(yourTurn(page)).toBeVisible();
    await expect(square(page, "a" + to)).toHaveAccessibleName(/pawn/);
    await button(page, "Done").tap();
    await expect(page.getByText("Guidance used.")).toBeVisible();
    await button(page, "Keep playing").tap();
    await button(page, "Practice").tap();
    await button(page, "Leave without saving").tap();
    await expect(button(page, league)).toBeVisible();
    expect(await page.evaluate(readProgress)).toEqual(before);
  });

  test(`SQ-27 AC-03: ${side} optional and independent games, keyboard, silent play and help`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      if ("speechSynthesis" in window) Object.defineProperty(speechSynthesis, "getVoices", { value: () => [] });
    });
    await open(page);
    const before = await page.evaluate(readProgress);
    for (const stage of [9, 10]) {
      await start(page, stage, side);
      await expect(yourTurn(page)).toBeVisible();
      await button(page, "Listen").press("Enter");
      await expect(page.getByText(/No local English voice|Audio isn’t available/)).toBeVisible();
      const [from, to] = side === "White" ? ["a2", "a3"] : ["a7", "a6"];
      await square(page, from).focus();
      for (const key of ["Enter", "ArrowUp", "Enter"]) await page.keyboard.press(key);
      await expect(square(page, to)).toHaveAccessibleName(/pawn/);
      await expect(yourTurn(page)).toBeVisible();
      await expect(page.locator('[data-last-move="to"]')).toHaveAccessibleName(/last move to/);
      await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
      if (stage === 10) {
        await expect(button(page, "Show one move")).toHaveCount(0);
        await button(page, "Done").tap();
        await expect(page.getByText("No guidance used.")).toBeVisible();
        await button(page, "Keep playing").tap();
        await button(page, "Switch to help").tap();
        await expect(square(page, to)).toHaveAccessibleName(/pawn/);
      }
      await button(page, "What changed?").tap();
      await expect(page.getByText(/going from/)).toBeVisible();
      await button(page, "Show one move").tap();
      await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
      await expect(yourTurn(page)).toBeVisible();
      await button(page, "Done").tap();
      await expect(page.getByText("Guidance used.")).toBeVisible();
      await button(page, "Leave without saving").tap();
    }
    expect(await page.evaluate(readProgress)).toEqual(before);
  });
}

test("SQ-27 AC-03: offline relaunch uses the cached opponent; profile change discards play", async ({ page, context }) => {
  await open(page);
  const before = await page.evaluate(readProgress);
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await start(page, 10, "Black", "Think ahead");
  await move(page, "a7", "a6");
  await expect(yourTurn(page)).toBeVisible();
  await page.reload();
  await openPractice(page, league, "tap");
  await start(page, 9, "White");
  await expect(square(page, "a7")).toHaveAccessibleName(/black pawn/);
  await move(page, "e2", "e4");
  await expect(yourTurn(page)).toBeVisible();
  await button(page, "Switch profile: Sky").tap();
  await button(page, "Leave without saving").tap();
  expect(await page.evaluate(readProgress)).toEqual(before);
  await page.getByRole("button", { name: /Leaf/ }).tap();
  await button(page, "Practice").tap();
  await expect(button(page, league)).toBeDisabled();
});

test("SQ-27 AC-03: temporary play, worker startup failure, retry and pause during a reply", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
    const Actual = window.Worker;
    let count = 0;
    window.Worker = class extends Actual {
      constructor(url: string | URL, options?: WorkerOptions) {
        if (++count === 1) throw new Error("Unavailable worker");
        super(url, options);
        if (count === 2) this.addEventListener("message", event => {
          event.stopImmediatePropagation();
          document.body.dataset.waiting = "true";
        });
      }
      terminate() {
        if (count === 2) delete document.body.dataset.waiting;
        super.terminate();
      }
    };
  });
  await page.goto("/");
  await page.getByTestId("create-profile").tap();
  await openPractice(page, league, "tap");
  await start(page, 9, "Black");
  await expect(page.getByText("Temporary play — not saved.", { exact: true })).toBeVisible();
  await button(page, "Retry").tap();
  await expect(page.locator("body")).toHaveAttribute("data-waiting", "true");
  await button(page, "Pause").tap();
  await expect(page.locator("body")).not.toHaveAttribute("data-waiting", "true");
  await expect(square(page, "d2")).toHaveAccessibleName(/white pawn/);
  await button(page, "Resume").tap();
  await expect(yourTurn(page)).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(button(page, "Resume")).toBeFocused();
  await button(page, "Done").tap();
  await button(page, "Leave without saving").tap();
  await expect(page.getByRole("heading", { name: "Mini Chess League" })).toBeVisible();
});

test("SQ-27 AC-03: mate, duplicate delivery and unscored replay", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      postMessage({ turn }: { turn: { revision: number } }) {
        const code = turn.revision === 1 ? "e7e5" : "d8h4";
        for (let i = 0; i < 2; i++) this.dispatchEvent(new MessageEvent("message", { data: { ...turn, code } }));
      }
    };
  });
  await open(page);
  const before = await page.evaluate(readProgress);
  await start(page, 9, "White");
  await button(page, "Show one move").tap();
  await move(page, "f2", "f3");
  await move(page, "g2", "g4");
  await expect(page.getByRole("heading", { name: /Checkmate.*Black wins/ })).toBeFocused();
  await expect(page.getByText("Guidance used.")).toBeVisible();
  await expect(square(page, "e1")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Replay").tap();
  await expect(square(page, "f2")).toHaveAccessibleName(/white pawn/);
  await button(page, "Done").tap();
  await expect(page.getByText("No guidance used.")).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
});

test("SQ-27 AC-03: desktop layout, dragging and a stalled search use a legal reply", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      postMessage() { document.body.dataset.search = "stalled"; }
    };
  });
  await open(page);
  await start(page, 10, "White");
  await square(page, "e2").dragTo(square(page, "e4"));
  await expect(page.locator("body")).toHaveAttribute("data-search", "stalled");
  await expect(square(page, "e4")).toHaveAccessibleName(/white pawn/);
  await expect(yourTurn(page)).toBeVisible();
  await expect(square(page, "c6")).toHaveAccessibleName(/black knight.*last move to/);
  await expect(page.locator(".board")).toBeInViewport({ ratio: 1 });
});
