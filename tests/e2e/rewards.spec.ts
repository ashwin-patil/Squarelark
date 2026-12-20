import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { celebrationsFor } from "../../src/celebrations";
import { playableWorld } from "../../src/engine";
import { journeyStops } from "../../src/journey";
import { finishJourneyOuting, starsFor, type LearningState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { beforePrizeReceipts, readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, visit } from "../fixtures/recall";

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
  const solve = async () => {
    await mission.press("Enter");
    for (const name of ["b6", "c5", "d4", "e3", "f2"]) await square(page, name).press("Enter");
    await button(page, "Check path").press("Enter");
  };
  await solve();
  await expect(updates(page)).toContainText("Includes 10 recall bonus stars");
  await screenshot(page, info, "accepted-recall-bonus");
  await button(page, "Done for now").press("Enter");
  await solve();
  await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  await expect(updates(page)).toHaveCount(0);
  const profile = (await page.evaluate(readProgress)).profiles[0];
  const bonus = profile.stars.awards.filter(a => a.reason === "recall");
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
