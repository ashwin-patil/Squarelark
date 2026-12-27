import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { celebrationsFor } from "../../src/celebrations";
import { playableWorld } from "../../src/engine";
import { journeyStops } from "../../src/journey";
import { createProfile, exportBackup, finishJourneyOuting, importBackup, starsFor, type LearningState } from "../../src/learning";
import { contrastRatio } from "../fixtures/contrast";
import { openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { beforePrizeReceipts, readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, returning, visit } from "../fixtures/recall";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });

const today = "2028-03-01";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const updates = (page: Page) => page.getByRole("list", { name: "New explorer rewards" });
const treasure = (page: Page) => button(page, "Treasure").click();

async function open(page: Page, seed?: unknown) {
  await page.clock.setFixedTime(new Date(`${today}T12:00:00Z`));
  if (test.info().tags.includes("@offline")) await openForOfflinePlay(page);
  else await page.goto("/");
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

async function holdStickerWrite(page: Page, fail = false, releaseEvent = "release-sticker-write") {
  await page.evaluate(({ fail, releaseEvent }) => {
    const { open } = IDBFactory.prototype;
    IDBFactory.prototype.open = function (...args) {
      IDBFactory.prototype.open = open;
      const request = open.apply(this, args);
      const ready = new Promise<void>(resolve => {
        window.addEventListener(releaseEvent, () => resolve(), { once: true });
      });
      Object.defineProperty(request, "onsuccess", {
        set(callback: (event: Event) => void) {
          request.addEventListener("success", event => {
            void ready.then(() => {
              if (fail) {
                const { put } = IDBObjectStore.prototype;
                IDBObjectStore.prototype.put = function () {
                  IDBObjectStore.prototype.put = put;
                  throw new DOMException("Test sticker write failure", "QuotaExceededError");
                };
              }
              callback(event);
            });
          }, { once: true });
        },
      });
      return request;
    };
  }, { fail, releaseEvent });
}

test("#119 AC-01/02: a restored, paused profile shares Treasure evidence without awarding on entry", async ({ page }, info) => {
  let state = play(explorer(), "piece-04", visit, { journeyPosition: 0 });
  for (const id of ["knight-01", "rook-01", "rook-02"]) state = play(state, id, returning);
  state = play(state, "rook-03", { ...visit, today });
  const scout = state.profiles[0];
  scout.settings.paused = true;
  await open(page, importBackup(exportBackup(state), 8));
  const before = await page.evaluate(readProgress);
  const profile = button(page, "Profile");
  await profile.press("Enter");
  await expect(profile).toHaveAttribute("aria-current", "page");
  await expect(page.locator("#page-title")).toBeFocused();
  await expect(page.getByText("Your owl buddy")).toBeVisible();
  await expect(page.getByText(/Play is paused for Scout/)).toBeVisible();
  await expect(button(page, "Reset learning progress")).toHaveCount(0);
  const totals = starsFor(scout, today);
  await expect(page.getByText(`${totals.rank} · ${totals.lifetime} total Lark Stars · ${totals.daily} today`)).toBeVisible();
  await expect(page.getByRole("progressbar", { name: /Progress to/ })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Journey stops explored" })).toHaveAttribute("value", "1");
  await expect(page.getByRole("progressbar", { name: "Straight & Diagonal Kingdom activities explored" })).toHaveAttribute("value", "3");
  await expect(page.getByText("First knight trophy", { exact: true })).toBeVisible();
  const streak = page.locator("header .practice-streak");
  await expect(streak).toContainText("Streak: 3");
  await screenshot(page, info, "paused-explorer-profile");
  await page.clock.setFixedTime(new Date("2028-03-02T00:00:00Z"));
  await expect(page.getByText(/total Lark Stars · 0 today/)).toBeVisible();
  await expect(streak).toContainText("Streak: 3");
  await page.clock.setFixedTime(new Date("2028-03-03T00:00:00Z"));
  await expect(streak).toContainText("Streak: 0");
  await expect(page.getByText(/Current streak: 0 practice days/)).toBeVisible();
  await expect(page.getByText(/Personal best: 3 practice days/)).toBeVisible();
  const sticker = button(page, `Open sticker earned ${today}`);
  await sticker.press("Enter");
  await expect(button(page, "Close sticker")).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
  await treasure(page);
  await expect(sticker).toBeVisible();
  await profile.click();
  await sticker.click();
  await button(page, "Close sticker").click();
  await expect(page.getByText("In your sticker book")).toBeVisible();
  await button(page, "See evidence for Rook traveler").press("Enter");
  await expect(page.locator(".history-list li")).toHaveCount(scout.badges.find(b => b.id === "rook")!.evidence.length);
  const saved = (await page.evaluate(readProgress)).profiles[0];
  expect(saved.viewedPrizeIds).toHaveLength(1);
  expect(saved.stars).toEqual(scout.stars);
});

test("#119 AC-01/04: the lesson streak and switcher share one row on a short phone", async ({ page }) => {
  const name = "EvergreenMeadowExplorerX";
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, createProfile(explorer(), name, "frog"));
  await page.getByTestId("continue-journey").tap();
  const mast = page.getByRole("banner");
  await expect(mast.getByRole("button", { name: "Profile", exact: true })).toHaveCount(0);
  await expect(mast.locator(".practice-streak")).toBeVisible();
  const switcher = button(page, `Switch profile: ${name}`);
  await expect(switcher).toBeVisible();
  expect((await switcher.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  expect((await mast.locator(".mast-inner").boundingBox())!.height).toBeLessThanOrEqual(60);
  expect(await mast.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(320);
});

test("#119 AC-01/03: offline board choices survive reload and switching without mixing explorers", { tag: "@offline" }, async ({ page, context }) => {
  const scout = play(explorer(), "knight-01", { ...visit, today });
  await open(page, createProfile(scout, "Fern", "frog"));
  await expectOfflineReady(page);
  await context.setOffline(true);
  const profile = button(page, "Profile");
  await profile.click();
  await expect(page.getByText("Your frog buddy")).toBeVisible();
  await expect(page.getByText("No stickers collected yet.")).toBeVisible();
  await expect(page.getByText(/0 total Lark Stars · 0 today/)).toBeVisible();
  await expect(page.locator("header .practice-streak")).toContainText("Streak: 0");
  await expect(button(page, "Meadow")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Lake").press("Enter");
  await expect(button(page, "Lake")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await openPractice(page, "Vision practice");
  await button(page, "Start round").tap();
  await expect(profile).toHaveCount(0);
  await expect(square(page, "a4")).toHaveCSS("background-color", "rgb(231, 245, 255)");
  await expect(square(page, "b4")).toHaveCSS("background-color", "rgb(131, 168, 200)");
  await button(page, "Leave round").tap();
  await button(page, "Switch profile: Fern").click();
  await expect(profile).toHaveCount(0);
  await button(page, "Scout").click();
  await profile.click();
  await expect(button(page, "Meadow")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("header .practice-streak")).toContainText("Streak: 1");
  await expect(button(page, `Open sticker earned ${today}`)).toBeVisible();
  await button(page, "Orchard").tap();
  await expect(button(page, "Orchard")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Switch profile: Scout").click();
  await button(page, "Fern").click();
  await profile.click();
  await expect(button(page, "Lake")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("First knight trophy", { exact: true })).toHaveCount(0);
  await button(page, "Restore default (Meadow)").click();
  await expect(button(page, "Meadow")).toHaveAttribute("aria-pressed", "true");
  const [first, second] = (await page.evaluate(readProgress)).profiles;
  expect(first).toEqual({ ...scout.profiles[0], boardTheme: "orchard" });
  expect(second.boardTheme).toBe("meadow");
  expect(second.vision.round?.cursor).toBe(0);
});

test("#145 AC-01: the first Vision arrow key stays on the board through lesson entry", async ({ page }, info) => {
  await open(page);
  await button(page, "Profile").click();
  await button(page, "Lake").press("Enter");
  await expect(button(page, "Lake")).toHaveAttribute("aria-pressed", "true");
  await openPractice(page, "Vision practice");
  const events = await page.evaluateHandle(() => {
    const log: string[] = [];
    // Enter once at insertion. Locator.press would refocus a8 and hide a late focus change.
    const observer = new MutationObserver(() => {
      const first = document.querySelector<HTMLButtonElement>('[data-square="a8"]');
      if (!first) return;
      observer.disconnect();
      const label = (node: EventTarget | null) => node instanceof HTMLElement ? node.dataset.square ?? node.id : "";
      document.addEventListener("focusin", e => log.push(`focus ${label(e.target)}`), true);
      document.addEventListener("keydown", e => log.push(`${e.key} ${label(e.target)}`), true);
      first.focus();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return log;
  });
  await button(page, "Start round").click();
  await square(page, "a8").waitFor({ state: "attached" });
  await page.keyboard.press("ArrowRight");
  const focused = await square(page, "b8").evaluate(node => new Promise<boolean>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(node === document.activeElement)));
  }));
  await page.keyboard.press("ArrowLeft");
  const log = await events.jsonValue();
  await info.attach("Vision entry", { body: JSON.stringify({ log, focused }), contentType: "application/json" });
  expect(log).toEqual(["focus a8", "ArrowRight a8", "focus b8", "ArrowLeft b8", "focus a8"]);
  expect(focused).toBe(true);
  await expect(square(page, "a8")).toBeFocused();
});

for (const theme of ["Meadow", "Lake", "Orchard"]) {
  test(`#119 AC-03: ${theme} preview, coordinates, keyboard focus and hints on both sides`, async ({ page }, info) => {
    await open(page);
    await button(page, "Profile").click();
    const choice = button(page, theme);
    await choice.press("Enter");
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    const preview = await choice.locator("[data-board-theme] > span").evaluateAll(cells =>
      cells.map(cell => getComputedStyle(cell).backgroundColor));
    const pieces = await choice.locator("[data-board-theme] svg").evaluateAll(art => art.map(piece => getComputedStyle(piece).stroke));
    expect(pieces).toHaveLength(2);
    expect(new Set(preview).size).toBe(2);
    for (const color of pieces) for (const fill of preview) expect(contrastRatio(color, fill)).toBeGreaterThanOrEqual(3);
    await openPractice(page, "Vision practice");
    await button(page, "Start round").click();
    for (const side of ["White", "Black"]) {
      if (side === "Black") await button(page, "Black-facing").click();
      const board = page.getByRole("group", { name: `Chessboard, ${side}-facing` });
      await expect(board.locator(".rank, .file")).toHaveCount(16);
      const labels = await board.locator(".rank, .file").evaluateAll(nodes => nodes.map(node => ({
        ink: getComputedStyle(node).color, fill: getComputedStyle(node.parentElement!).backgroundColor,
      })));
      expect(new Set(labels.map(l => l.fill))).toEqual(new Set(preview));
      for (const { ink, fill } of labels) expect(contrastRatio(ink, fill)).toBeGreaterThanOrEqual(4.5);
      const first = board.getByRole("button").first();
      await first.press("ArrowRight");
      for (const square of [board.getByRole("button").nth(1), first]) {
        await expect(square).toBeFocused();
        await expect(square).toHaveCSS("outline-style", "solid");
        await expect(square).toBeInViewport({ ratio: 1 });
        const colors = await square.evaluate(node => [getComputedStyle(node).outlineColor, getComputedStyle(node).backgroundColor]);
        expect(contrastRatio(colors[0], colors[1])).toBeGreaterThanOrEqual(3);
        await square.press("ArrowLeft");
      }
    }
    await button(page, "Get a hint").click();
    await expect(page.locator(".axis-clue")).toHaveCount(2);
    const hint = await page.locator(".axis-clue").first().evaluate(node => [getComputedStyle(node).color, getComputedStyle(node).backgroundColor]);
    expect(contrastRatio(hint[0], hint[1])).toBeGreaterThanOrEqual(4.5);
    await screenshot(page, info, `${theme}-black-facing-hint`);
  });
}

test("#119 AC-03: a rejected theme write leaves the selected board and saved state intact", async ({ page }) => {
  await open(page);
  await button(page, "Profile").click();
  const before = await page.evaluate(readProgress);
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Test board theme failure", "QuotaExceededError");
    };
  });
  await button(page, "Lake").press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Change not saved." })).toBeVisible();
  await expect(button(page, "Meadow")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(readProgress)).toEqual(before);
  await button(page, "Lake").press("Enter");
  await expect(button(page, "Lake")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Change not saved/)).toHaveCount(0);
});

test("#119 AC-01/03: a temporary explorer can use a theme for this visit only", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
  });
  await open(page);
  await button(page, "Profile").click();
  await expect(page.getByText("Temporary play — not saved.")).toBeVisible();
  await expect(page.getByText("Stickers are only collected in saved play.")).toBeVisible();
  await button(page, "Orchard").tap();
  await expect(button(page, "Orchard")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await expect(button(page, "Profile")).toHaveCount(0);
});

test("SQ-15 AC-02/03: Treasure keeps legacy and interrupted stickers; keyboard Done works offline", { tag: "@offline" }, async ({ page, context }, info) => {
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

  await expectOfflineReady(page, { timeout: 5_000 });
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
  const beforeReveal = await page.evaluate(readProgress);
  expect(starsFor(beforeReveal.profiles[0], today).daily).toBe(10);
  await button(page, "Reveal daily sticker").press("Enter");
  const sticker = celebrationsFor(beforeReveal.profiles[0]).unviewedPrizes.find(prize => prize.localDate === today)!;
  const revealed = page.locator("p[tabindex='-1']").filter({ hasText: sticker.localDate });
  await expect(revealed).toBeFocused();
  await expect(revealed).toContainText("Silly knight glasses");
  await expect(updates(page).locator('svg[viewBox="0 0 64 64"]')).toHaveCSS("animation-name", "none");
  expect(await page.evaluate(readProgress)).toEqual(beforeReveal);
  await screenshot(page, info, "saved-success-after-optional-reveal");
  await button(page, "Done for now").press("Enter");

  await page.reload();
  await treasure(page);
  const pending = page.getByRole("button", { name: `Open sticker earned ${today}` });
  await expect(pending).toBeVisible();
  const stored = await page.evaluate(readProgress);
  expect(stored.profiles[0].stars.awards).toEqual(beforeReveal.profiles[0].stars.awards);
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
  const afterClose = (await page.evaluate(readProgress)).profiles[0];
  expect(afterClose.stars.awards).toEqual(beforeReveal.profiles[0].stars.awards);
  expect(afterClose.viewedPrizeIds).toEqual([...stored.profiles[0].viewedPrizeIds, sticker.id]);
  await button(page, "See evidence for Rook traveler").press("Enter");
  await expect(page.getByRole("heading", { name: "Rook traveler evidence" })).toBeVisible();
  await expect(page.locator(".history-list li")).toHaveCount(badge.evidence.length);
});

test("SQ-32 AC-02: finishing a world celebrates it beside the saved awards", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const world = playableWorld("jumps");
  let state = play(explorer(), "square-01");
  for (const { id } of world.activities) {
    if (id !== "knight-01") state = play(state, id);
  }
  await open(page, state);
  await page.locator("summary").filter({ hasText: "The Knight Trail" }).tap();
  await page.getByTestId("continue-knight-trail").tap();
  await square(page, "d4").tap();
  await square(page, "e6").tap();
  await expect(page.getByText("Raise the flag! You explored a whole world.")).toBeVisible();
  await expect(updates(page)).toContainText(`${world.name}: ${world.activities.length} of ${world.activities.length} activities explored`);
  const saved = (await page.evaluate(readProgress)).profiles[0];
  const total = starsFor(saved, today).daily;
  expect(total).toBeGreaterThan(0);
  await expect(updates(page)).toContainText(`+${total} Lark Stars`);
  await expect(button(page, "Done for now")).toBeInViewport({ ratio: 1 });
  await button(page, "Reveal daily sticker").tap();
  await expect(updates(page).getByText("Silly knight glasses")).toBeVisible();
  await expect(updates(page).locator('svg[viewBox="0 0 64 64"]')).not.toHaveCSS("animation-name", "none");
  await screenshot(page, info, "world-finish-and-sticker");
  await button(page, "Done for now").tap();
  await expect(updates(page)).toHaveCount(0);
});

test("SQ-15 AC-02: the pinned final puzzle shows one bonus and replay never pays", async ({ page }, info) => {
  await open(page);
  await openPractice(page, "Daily Puzzles");
  await button(page, "Start puzzles").click();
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
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).press("Enter");
  const mission = page.getByRole("region", { name: "Activities in Straight & Diagonal Kingdom" }).getByRole("button", { name: /A different diagonal/ });
  const solve = async (path: string[]) => {
    await mission.press("Enter");
    for (const name of path) await square(page, name).press("Enter");
    await button(page, "Check path").press("Enter");
  };
  await solve(["b6", "c5", "d4", "e3", "f2"]);
  await expect(updates(page)).toContainText("Includes 10 recall bonus stars");
  await screenshot(page, info, "accepted-recall-bonus");
  await button(page, "Done for now").press("Enter");
  await solve(["a6", "b5", "c4", "d3", "e2"]);
  await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  await expect(updates(page)).toHaveCount(0);
  const profile = (await page.evaluate(readProgress)).profiles[0];
  const bonus = profile.stars.awards.filter(a => a.reason === "recall");
  expect(profile.history.at(-1)?.question).toMatchObject({ activityId: "move-bishop-04", seed: 4 });
  expect(bonus).toHaveLength(1);
  expect(profile.history.find(e => e.id === bonus[0].eventId)?.starEvidence).toEqual({ recallOf: "miss" });
  expect(profile.history.at(-1)?.starEvidence).toBeUndefined();
});

test("SQ-15 AC-02: Read latest and retry save the original solve without stale recall", async ({ page }) => {
  let state = play(explorer(), "move-bishop-02", visit, { id: "miss", outcome: "bad-trace" });
  state = play(play(state, "knight-01"), "knight-02");
  await open(page, state);
  await openPractice(page, "Explore worlds");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).click();
  await page.getByRole("region", { name: "Activities in Straight & Diagonal Kingdom" }).getByRole("button", { name: /A different diagonal/ }).click();
  for (const name of ["b6", "c5", "d4", "e3", "f2"]) await square(page, name).click();

  const saved = await page.evaluate(readProgress);
  const changed = play(saved, "move-bishop-02", visit, { id: "newer-miss", outcome: "bad-trace" });
  await page.evaluate(seedProgress, { ...changed, revision: saved.revision + 1 });
  await button(page, "Check path").click();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await button(page, "Read latest saved progress").click();
  await page.clock.setFixedTime(new Date("2028-03-02T12:00:00Z"));
  await button(page, "Retry saving this action").click();
  await expect(updates(page)).toContainText("+10 Lark Stars");
  await expect(updates(page)).not.toContainText("recall bonus");
  const profile = (await page.evaluate(readProgress)).profiles[0];
  const solves = profile.history.filter(e => e.activityId === "move-bishop-04");
  expect(solves).toHaveLength(1);
  expect(solves[0].timestamp).toBe(`${today}T12:00:00.000Z`);
  expect(solves[0].starEvidence).toBeUndefined();
});

for (const flow of ["movement Done", "notation Done", "notation Next", "journey Next", "journey Done"] as const) {
  test(`SQ-15 AC-03: ${flow} navigates during a pending sticker acknowledgement`, async ({ page }) => {
    if (flow.startsWith("notation")) {
      await open(page);
      await openPractice(page, "Read the Move");
      await button(page, "Continue: A pawn called e4").click();
      await square(page, "e2").click();
      await square(page, "e4").click();
    } else if (flow === "movement Done") {
      await open(page, play(play(explorer(), "piece-01"), "square-01"));
      await page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
      await page.getByTestId("continue-knight-trail").click();
      await square(page, "d4").click();
      await square(page, "e6").click();
    } else {
      await open(page);
      await page.getByTestId("continue-journey").click();
      await button(page, "Pawn").click();
    }
    await expect(updates(page)).toContainText("New daily sticker");
    const solved = await page.evaluate(readProgress);
    await button(page, "Reveal daily sticker").click();
    const close = button(page, "Close sticker");
    await page.evaluate(() => {
      const { put } = IDBObjectStore.prototype;
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("Test sticker write failure", "QuotaExceededError");
      };
    });
    await close.click();
    await expect(page.getByText(/Sticker change not saved.*Test sticker write failure/)).toBeVisible();
    await expect(page.getByText(/Could not mark this sticker viewed/)).toBeVisible();
    await expect(close).toBeEnabled();
    await holdStickerWrite(page);
    await close.click();
    await expect(close).toBeDisabled();
    try {
      const done = button(page, "Done for now");
      await expect(done).toBeEnabled();
      if (flow === "notation Next") {
        await button(page, "Next example").click();
        await expect(page.getByRole("heading", { name: "The d-file start" })).toBeVisible();
      } else if (flow === "journey Next") {
        await button(page, "Next: Pawn parcel path").click();
        await expect(page.getByRole("heading", { name: "Pawn parcel path" })).toBeVisible();
      } else {
        await done.press("Enter");
        await expect(close).toHaveCount(0);
        if (flow === "journey Done") {
          await expect(button(page, "Pawn parcel path, Current stop, recommended next")).toBeVisible();
          await button(page, "Continue adventure").press("Enter");
          await button(page, "Done for now").press("Enter");
          await treasure(page);
          await button(page, "Practice journal").click();
          await expect(page.getByRole("heading", { name: "Practice journal" })).toBeVisible();
          await expect(page.getByRole("status").filter({ hasText: "Saving your sticker" })).toBeVisible();
        } else if (flow === "movement Done") {
          await treasure(page);
          await button(page, "Practice journal").click();
          await expect(page.getByRole("heading", { name: "Practice journal" })).toBeVisible();
        }
      }
    } finally {
      await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
    }
    await expect.poll(async () => {
      const profile = (await page.evaluate(readProgress)).profiles[0];
      const sticker = celebrationsFor(profile).dailyPrizes.find(prize => prize.localDate === today);
      return !!sticker && profile.viewedPrizeIds.includes(sticker.id);
    }).toBe(true);
    if (flow === "journey Done") {
      await expect.poll(async () => {
        const saved = await page.evaluate(readProgress);
        return [saved.revision, saved.profiles[0].journey.outingProgress];
      }).toEqual([solved.revision + 2, 0]);
      await expect(page.getByRole("heading", { name: "Practice journal" })).toBeVisible();
      await button(page, "Adventure").click();
      await button(page, "Journey map").click();
      await button(page, "Pawn parcel path, Current stop, recommended next").click();
      await expect(page.getByRole("heading", { name: "Pawn parcel path" })).toBeVisible();
    }
  });
}

test("SQ-15 AC-03: Done overrides Keep going while a sticker saves at the outing limit", async ({ page }) => {
  let state = explorer();
  for (const [journeyPosition, stop] of journeyStops.slice(0, 3).entries()) {
    state = play(state, stop.id, visit, { journeyPosition });
  }
  await open(page, state);
  await page.getByTestId("continue-journey").click();
  for (const name of ["b7", "b8"]) await square(page, name).press("Enter");
  await button(page, "Check path").press("Enter");
  await expect(updates(page)).toContainText("New daily sticker");
  await expect(page.getByText("A wing wave for finishing your outing!")).toBeVisible();
  await button(page, "Reveal daily sticker").click();
  await holdStickerWrite(page);
  await button(page, "Close sticker").click();
  try {
    await button(page, "Keep going").press("Enter");
    await expect(button(page, "Back to journey")).toBeEnabled();
    await button(page, "Done for now").press("Enter");
    await expect(button(page, `${journeyStops[4].title}, Current stop, recommended next`)).toBeVisible();
    await button(page, "Continue anyway").press("Enter");
    await button(page, "Done for now").press("Enter");
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
  }
  await expect.poll(async () => (await page.evaluate(readProgress)).profiles[0].journey.outingProgress).toBe(0);
  await expect(button(page, `${journeyStops[4].title}, Current stop, recommended next`)).toBeVisible();
});

test("SQ-15 AC-03: Done cancels a waiting Vision round start before the outing limit", async ({ page }) => {
  const kingGate = journeyStops.findIndex(stop => stop.id === "move-king-04");
  let state = explorer();
  for (const [journeyPosition, stop] of journeyStops.slice(0, kingGate).entries()) {
    state = play(state, stop.id, visit, { journeyPosition });
  }
  await open(page, finishJourneyOuting(state, state.activeId!));
  await page.getByTestId("continue-journey").click();
  for (const name of ["g2", "g1"]) await square(page, name).press("Enter");
  await button(page, "Check path").press("Enter");
  await expect(updates(page)).toContainText("New daily sticker");
  const solved = await page.evaluate(readProgress);
  await button(page, "Reveal daily sticker").click();
  await holdStickerWrite(page);
  await button(page, "Close sticker").click();
  try {
    await button(page, "Next: Vision practice").press("Enter");
    await expect(button(page, "Back to journey")).toBeEnabled();
    await button(page, "Done for now").press("Enter");
    await expect(button(page, "Vision practice, Current stop, recommended next")).toBeVisible();
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
  }
  await expect.poll(async () => {
    const saved = await page.evaluate(readProgress);
    const { journey, vision, viewedPrizeIds } = saved.profiles[0];
    return [saved.revision, journey.outingProgress, vision.round, viewedPrizeIds.length];
  }).toEqual([solved.revision + 2, 0, null, 1]);
  await expect(button(page, "Vision practice, Current stop, recommended next")).toBeVisible();
});

for (const leave of [false, true]) test(`SQ-34 AC-01: after keyboard Close fails, ${leave ? "leave and recover the sticker in Treasure" : "focus returns to retry"}`, async ({ page }) => {
  await open(page);
  await page.getByTestId("continue-journey").click();
  await button(page, "Pawn").click();
  const close = button(page, "Close sticker");
  const reveal = button(page, "Reveal daily sticker");
  await expect(close.or(reveal)).toBeVisible();
  if (await reveal.isVisible()) await reveal.press("Enter");
  const before = await page.evaluate(readProgress);
  await holdStickerWrite(page, true);
  await close.press("Enter");
  await expect(close).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
  await expect(page.getByRole("alert").filter({ hasText: "Sticker change not saved." })).toBeVisible();
  await expect(close).toBeEnabled();
  await expect(close).toBeFocused();
  expect(await page.evaluate(readProgress)).toEqual(before);
  if (leave) {
    await button(page, "Done for now").press("Enter");
    await expect(button(page, "Pawn parcel path, Current stop, recommended next")).toBeVisible();
    await treasure(page);
    await expect((await page.evaluate(readProgress)).profiles[0].viewedPrizeIds).toHaveLength(0);
    await button(page, `Open sticker earned ${today}`).press("Enter");
    await close.press("Enter");
  } else await page.keyboard.press("Enter");
  await expect(page.getByText("In your sticker book")).toBeVisible();
  const after = await page.evaluate(readProgress);
  expect(after.revision).toBe(before.revision + (leave ? 2 : 1));
  expect(after.profiles[0].viewedPrizeIds).toHaveLength(1);
  expect(after.profiles[0].history).toEqual(before.profiles[0].history);
});

test("SQ-15 AC-03: a failed sticker acknowledgement stays visible after Journey Done saves", async ({ page }) => {
  await open(page);
  await page.getByTestId("continue-journey").click();
  await button(page, "Pawn").click();
  await button(page, "Reveal daily sticker").click();
  const close = button(page, "Close sticker");
  await holdStickerWrite(page, true);
  await close.click();
  try {
    await button(page, "Done for now").press("Enter");
    await expect(button(page, "Pawn parcel path, Current stop, recommended next")).toBeVisible();
  } finally {
    await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
  }
  await expect.poll(async () => (await page.evaluate(readProgress)).profiles[0].journey.outingProgress).toBe(0);
  const saved = (await page.evaluate(readProgress)).profiles[0];
  expect(celebrationsFor(saved).unviewedPrizes).toHaveLength(1);
  await expect(page.getByRole("alert").filter({ hasText: "Sticker change not saved." })).toContainText("Test sticker write failure");
  await treasure(page);
  await button(page, `Open sticker earned ${today}`).click();
  await close.click();
  await expect(page.getByText("In your sticker book")).toBeVisible();
  await expect(page.getByText("Test sticker write failure", { exact: false })).toHaveCount(0);
});

test("SQ-15 AC-02: Treasure rolls over today's Stars without leaving or rewriting progress", async ({ page }) => {
  await open(page, play(explorer(), "knight-01", { ...visit, today }));
  await treasure(page);
  const before = await page.evaluate(readProgress);
  await expect(page.getByText(/10 total Lark Stars · 10 today/)).toBeVisible();
  await page.clock.setFixedTime(new Date("2028-03-02T00:00:00Z"));
  await expect(page.getByText(/10 total Lark Stars · 0 today/)).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
});

for (const queuedOuting of [false, true]) {
  test(`SQ-15 AC-03: a second sticker waits for ${queuedOuting ? "a queued outing save" : "another sticker save"}`, async ({ page }) => {
    const earlier = visit.today;
    const first = play(explorer(), "knight-01");
    const openSticker = (day: string) => button(page, `Open sticker earned ${day}`).click();
    const closeSticker = (day: string) => page.getByRole("listitem").filter({ hasText: day })
      .getByRole("button", { name: "Close sticker", exact: true });

    await open(page, queuedOuting ? first : play(first, "knight-02", { ...visit, today }));
    if (queuedOuting) {
      await page.getByTestId("continue-journey").click();
      await button(page, "Pawn").click();
      await expect(updates(page)).toContainText("New daily sticker");
      await button(page, "Reveal daily sticker").click();
    } else {
      await treasure(page);
      await openSticker(today);
      await openSticker(earlier);
    }

    await holdStickerWrite(page);
    try {
      if (queuedOuting) {
        await button(page, "Close sticker").click();
        await button(page, "Done for now").press("Enter");
        await treasure(page);
        await openSticker(earlier);
      } else {
        await closeSticker(today).click();
      }
      await expect(closeSticker(earlier)).toBeDisabled();
      await expect(page.getByRole("status").filter({ hasText: "Saving your sticker" })).toBeVisible();
      await expect(page.getByText("You can close another sticker when saving finishes.")).toBeVisible();
      await expect(button(page, "Practice journal")).toBeEnabled();
      await expect(page.getByText(/Could not mark this sticker viewed/)).toHaveCount(0);
      if (queuedOuting) {
        await holdStickerWrite(page, false, "release-outing-write");
        await page.evaluate(() => window.dispatchEvent(new Event("release-sticker-write")));
        await expect(page.getByRole("status").filter({ hasText: "Saving your sticker" })).toHaveCount(0);
        await expect(page.getByRole("status").filter({ hasText: "Saving your place in Adventure" })).toBeVisible();
        await expect(closeSticker(earlier)).toBeDisabled();
        await expect(button(page, "Practice journal")).toBeEnabled();
      }
    } finally {
      await page.evaluate(() => {
        window.dispatchEvent(new Event("release-sticker-write"));
        window.dispatchEvent(new Event("release-outing-write"));
      });
    }
    await expect(closeSticker(earlier)).toBeEnabled();
    await closeSticker(earlier).click();
    await expect(page.getByText("In your sticker book", { exact: true })).toHaveCount(2);
    const saved = (await page.evaluate(readProgress)).profiles[0];
    expect(saved.viewedPrizeIds).toHaveLength(2);
    if (queuedOuting) expect(saved.journey.outingProgress).toBe(0);
  });
}
