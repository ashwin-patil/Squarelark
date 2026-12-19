import { expect, test, type Page } from "@playwright/test";
import { visionRoundIds } from "../../src/engine";
import { classicStops, isVisionJourneyStop, journeyStops } from "../../src/journey";
import { beginVision, createProfile, emptyState, finishJourneyOuting, recordEvent, type RecordInput } from "../../src/learning";
import { readProgress, saves, seedProgress } from "../fixtures/progress";

const viewports = [
  { width: 320, height: 568 }, { width: 390, height: 844 },
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 }, { width: 1024, height: 768 },
];

function progressAt(cursor: number, outingStart = 0) {
  let state = createProfile(emptyState(), "Scout", "owl");
  const profile = state.profiles[0].id;
  for (const [position, stop] of journeyStops.slice(0, cursor).entries()) {
    if (position === outingStart && position > 0) state = finishJourneyOuting(state, profile);
    const add = (activityId: string, extra: Partial<RecordInput>) => {
      state = recordEvent(state, profile, {
        id: `map-${position}-${activityId}`, activityId, sessionId: `map-${position}`,
        outcome: "completed", assistance: "independent", now: new Date("2026-12-16T12:00:00Z"), ...extra,
      });
    };
    if (isVisionJourneyStop(stop)) {
      state = beginVision(state, profile);
      const { id, index } = state.profiles[0].vision.round!;
      visionRoundIds(index).forEach((activityId, marker, round) => add(activityId, {
        visionRoundId: id, visionMode: "round", ...(marker === round.length - 1 ? { journeyPosition: position } : {}),
      }));
    } else add(stop.id, { journeyPosition: position });
  }
  return state;
}

const map = (page: Page) => page.getByRole("region", { name: "Recommended journey map" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const current = (page: Page, title: string) => button(page, `${title}, Current stop, recommended next`);
const openMap = (page: Page) => button(page, "Journey map").click();

for (const viewport of viewports) {
  for (const [place, cursor] of [["start", 0], ["middle", 15], ["boundary", 20], ["last", 39], ["finish", 40]] as const) {
    test(`AC-01 ${viewport.width}x${viewport.height} ${place}: saved stop and play fit on entry and after reload`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(page.getByTestId("create-profile")).toBeVisible();
      const progress = progressAt(cursor);
      expect(progress.profiles[0].journey.cursor).toBe(cursor);
      await page.evaluate(seedProgress, progress);
      await page.reload();
      for (const entry of ["entry", "reload"]) {
        if (entry === "reload") await page.reload();
        await openMap(page);
        const finished = cursor === journeyStops.length;
        const stop = finished ? button(page, `${journeyStops[cursor - 1].title}, Completed stop`) : current(page, journeyStops[cursor].title);
        await expect(map(page).locator('[aria-current="step"]')).toHaveCount(finished ? 0 : 1);
        await expect(stop.getByTestId("map-buddy")).toHaveCount(1);
        const play = finished ? button(page, "Replay adventure") : page.getByTestId("continue-journey");
        if (entry === "entry") {
          const path = test.info().outputPath(`map-${viewport.width}x${viewport.height}-${place}.png`);
          await page.screenshot({ path, animations: "disabled" });
          await test.info().attach("map viewport", { path, contentType: "image/png" });
        }
        for (const target of [stop, play]) {
          const box = await target.boundingBox();
          expect(box).not.toBeNull();
          expect(box!.x).toBeGreaterThanOrEqual(0);
          expect(box!.y).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
          expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
          expect(box!.width).toBeGreaterThanOrEqual(44);
          expect(box!.height).toBeGreaterThanOrEqual(44);
          await expect(target).toBeInViewport({ ratio: 1 });
          expect(await target.evaluate(element => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
          })).toBe(true);
        }
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        const nearby = map(page).getByRole("list", { name: "Recommended journey stops" }).getByRole("button");
        await expect(nearby).toHaveCount(5);
        if (viewport.height >= 768) {
          for (const target of await nearby.all()) await expect(target).toBeInViewport({ ratio: 1 });
        }
      }
    });
  }
}

test("AC-01/02 map gives the route visible markers and grows only earned scenery", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await page.evaluate(seedProgress, progressAt(0));
  await page.reload();
  await openMap(page);
  const region = map(page);
  await expect(region.getByTestId("map-route-segment")).toHaveCount(4);
  const alignment = await region.getByTestId("map-route-segment").evaluateAll(segments => {
    const buttons = Array.from(document.querySelectorAll(".journey-map-stops button"));
    return segments.flatMap((segment, index) => {
      const path = segment.querySelector("path")!;
      const matrix = path.getScreenCTM()!;
      return [0, path.getTotalLength()].map((distance, end) => {
        const point = path.getPointAtLength(distance).matrixTransform(matrix);
        const rect = buttons[index + end].getBoundingClientRect();
        return Math.hypot(point.x - (rect.x + rect.width / 2), point.y - (rect.y + rect.height / 2));
      });
    });
  });
  expect(Math.max(...alignment)).toBeLessThan(2);
  await expect(region.locator('[data-stop-status="current"]')).toHaveCount(1);
  await expect(region.locator('[data-stop-status="upcoming"]')).toHaveCount(4);
  await expect(region.getByTestId("map-bloom")).toHaveCount(0);
  await expect(region.getByRole("img", { name: /your castle/i })).toHaveCount(0);
  await page.evaluate(seedProgress, progressAt(25));
  await page.reload();
  await openMap(page);
  await expect(region.getByTestId("map-bloom")).toHaveCount(2);
  await expect(region.locator('[data-stop-status="completed"]')).toHaveCount(2);
  await expect(region.getByRole("img", { name: /Your castle: .*golden pennant/i })).toBeVisible();
});

test("AC-02 ordered route, bridge, reduced motion and keyboard return preserve the saved stop", async ({ page }) => {
  const cursor = 10;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await page.evaluate(seedProgress, progressAt(cursor));
  await page.reload();
  await openMap(page);

  const region = map(page);
  const list = region.getByRole("list", { name: "Recommended journey stops" });
  for (const [offset, stop] of journeyStops.slice(cursor - 2, cursor + 3).entries()) {
    const status = offset < 2 ? "Completed stop" : offset === 2 ? "Current stop, recommended next" : "Upcoming stop";
    await expect(list.getByRole("button").nth(offset)).toHaveAccessibleName(`${stop.title}, ${status}`);
  }
  await expect(region.getByText("Bridge to Straight & Diagonal Kingdom", { exact: true })).toBeVisible();
  await expect(current(page, journeyStops[cursor].title)).toHaveAccessibleDescription(
    `Stop 11 of ${journeyStops.length}. Bridge to Straight & Diagonal Kingdom.`,
  );
  await expect(region.getByTestId("map-buddy")).toHaveCSS("animation-name", "none");
  await region.locator("summary").filter({ hasText: "World landmarks" }).press("Enter");
  await expect(region.getByText("Pattern Academy", { exact: true })).toBeVisible();
  await expect(region.getByText("Opening Academy", { exact: true })).toBeVisible();
  await expect(region.getByText("Endgame Valley", { exact: true })).toBeVisible();
  await expect(region.getByText("Thinking Island", { exact: true })).toBeVisible();
  await expect(region.getByText("Strategy Kingdom", { exact: true })).toBeVisible();
  await expect(region.getByText("Puzzle Masters", { exact: true })).toBeVisible();
  await expect(region.getByText("Championship Castle", { exact: true })).toHaveCount(0);

  await button(page, "All stops").press("Enter");
  await expect(region.getByRole("heading", { name: `All ${journeyStops.length} stops` })).toBeFocused();
  await expect(list.getByRole("listitem")).toHaveCount(journeyStops.length);
  await expect(list.locator("strong")).toHaveText(journeyStops.map(({ title }) => title));
  await list.getByRole("button").last().scrollIntoViewIfNeeded();
  const back = button(page, "Back to my stop");
  await expect(back).toBeInViewport({ ratio: 1 });
  await back.press("Enter");
  const saved = current(page, journeyStops[cursor].title);
  await expect(saved).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, `${journeyStops[cursor + 1].title}, Upcoming stop`)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: journeyStops[cursor + 1].title, exact: true })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].journey.cursor).toBe(cursor);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) test(
  `AC-02 offline touch returns the buddy once on completion (${reducedMotion})`, async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => {
    document.addEventListener("animationstart", event => {
      if (event.target instanceof HTMLElement && event.target.dataset.testid === "map-buddy") {
        document.documentElement.dataset.buddyTrips = String(Number(document.documentElement.dataset.buddyTrips ?? 0) + 1);
      }
    });
  });
  await page.goto("/");
  await page.getByRole("textbox").fill("Offline explorer");
  await page.getByTestId("create-profile").click();
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline play", { timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await openMap(page);
  const buddy = map(page).getByTestId("map-buddy");
  await expect(buddy).toHaveCSS("animation-name", "none");
  await expect(current(page, journeyStops[0].title).getByTestId("map-buddy")).toBeVisible();
  await current(page, journeyStops[0].title).tap();
  await button(page, "Pawn").tap();
  await expect(button(page, "Next: Pawn parcel path")).toBeVisible();
  await button(page, "Done for now").tap();
  await expect(current(page, journeyStops[1].title).getByTestId("map-buddy")).toBeVisible();
  const trip = page.locator("html");
  if (reducedMotion === "reduce") {
    await expect(buddy).toHaveCSS("animation-name", "none");
    await expect(trip).not.toHaveAttribute("data-buddy-trips", /.+/);
  } else {
    await expect(trip).toHaveAttribute("data-buddy-trips", "1");
    const centers = await buddy.evaluate(node => {
      const animation = node.getAnimations()[0];
      const centerX = () => {
        const { x, width } = node.getBoundingClientRect();
        return x + width / 2;
      };
      animation.pause();
      animation.currentTime = 0;
      const startX = centerX();
      animation.finish();
      return [startX, centerX()];
    });
    const previousBox = (await button(page, `${journeyStops[0].title}, Completed stop`).boundingBox())!;
    const currentBox = (await current(page, journeyStops[1].title).boundingBox())!;
    expect(centers[0]).toBeCloseTo(previousBox.x + previousBox.width / 2, 0);
    expect(centers[1]).toBeCloseTo(currentBox.x + currentBox.width / 2, 0);
    await expect(buddy).toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  await expect(buddy).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(buddy).toHaveCSS("animation-name", "none");
  if (reducedMotion === "reduce") await expect(trip).not.toHaveAttribute("data-buddy-trips", /.+/);
  else await expect(trip).toHaveAttribute("data-buddy-trips", "1");
  await button(page, "All stops").click();
  await button(page, "Back to my stop").click();
  await expect(buddy).toHaveCSS("animation-name", "none");
  await expect(button(page, `${journeyStops[0].title}, Completed stop`)).toBeVisible();
  const saved = (await page.evaluate(readProgress)).profiles[0];
  expect(saved.journey.cursor).toBe(1);
  expect(saved.history.filter(event => event.journeyPosition === 0)).toHaveLength(1);
});

for (const view of ["nearby map", "all stops"] as const) {
  test(`AC-02 outing limit stays with the play and rest choices in ${view}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await expect(page.getByTestId("create-profile")).toBeVisible();
    const cursor = journeyStops.length - 1;
    const progress = progressAt(cursor, cursor - 4);
    expect(progress.profiles[0].journey.cursor).toBe(cursor);
    expect(progress.profiles[0].journey.outingProgress).toBe(progress.profiles[0].settings.sessionLength);
    await page.evaluate(seedProgress, progress);
    await page.reload();
    await openMap(page);
    if (view === "all stops") await button(page, "All stops").click();

    const play = button(page, "Continue anyway");
    const rest = button(page, "Done for now");
    const explanation = map(page).getByRole("status").filter({ hasText: "4 stops" });
    const path = test.info().outputPath(`outing-limit-${view.replaceAll(" ", "-")}.png`);
    await page.screenshot({ path, animations: "disabled" });
    await test.info().attach("outing limit viewport", { path, contentType: "image/png" });
    await expect(play).toBeInViewport({ ratio: 1 });
    await expect(rest).toBeInViewport({ ratio: 1 });
    await expect(explanation).toBeInViewport({ ratio: 1 });
    await expect(play).toHaveAccessibleDescription(/4 stops.*rest or keep going/i);
    if (view === "nearby map") {
      await expect(current(page, journeyStops[cursor].title)).toBeInViewport({ ratio: 1 });
    }
    const playBox = (await play.boundingBox())!;
    const noteBox = (await explanation.boundingBox())!;
    expect(Math.abs(noteBox.y - playBox.y - playBox.height)).toBeLessThanOrEqual(16);
  });
}

test("AC-02 keyboard map switching keeps focus visible from a scrolled outing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const cursor = journeyStops.length - 1;
  await page.evaluate(seedProgress, progressAt(cursor, cursor - 4));
  await page.reload();
  await openMap(page);
  await expect(button(page, "Continue anyway")).toBeVisible();

  await map(page).getByText("World landmarks", { exact: true }).click();
  const all = button(page, "All stops");
  await all.evaluate(element => {
    element.scrollIntoView({ block: "start" });
    element.focus({ preventScroll: true });
  });
  await expect(map(page).getByRole("heading", { name: "Your learning journey" })).not.toBeInViewport();
  await page.keyboard.press("Enter");
  const routeHeading = map(page).getByRole("heading", { name: `All ${journeyStops.length} stops` });
  await expect(routeHeading).toBeFocused();
  await expect(routeHeading).toBeInViewport({ ratio: 1 });
  expect((await routeHeading.boundingBox())!.y).toBeGreaterThanOrEqual(8);

  const saved = current(page, journeyStops[cursor].title);
  await saved.evaluate(element => element.scrollIntoView({ block: "center" }));
  const back = button(page, "Back to my stop");
  await expect(back).toBeInViewport({ ratio: 1 });
  await back.evaluate(element => element.focus({ preventScroll: true }));
  await page.keyboard.press("Enter");
  await expect(saved).toBeFocused();
  await expect(saved).toBeInViewport({ ratio: 1 });
  const savedBox = (await saved.boundingBox())!;
  expect(savedBox.y).toBeGreaterThanOrEqual(8);
  expect(savedBox.y + savedBox.height).toBeLessThanOrEqual(560);
});

test("AC-02 a finished classic explorer can browse deep replay without disturbing a different paused profile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const progress = structuredClone(saves.v4);
  progress.activeId = "moss";
  progress.profiles[0].settings = { ...progress.profiles[0].settings, paused: true };
  await page.evaluate(seedProgress, progress);
  await page.reload();
  await openMap(page);
  await expect(button(page, "Replay adventure")).toBeInViewport();
  await expect(map(page).locator('[aria-current="step"]')).toHaveCount(0);
  await button(page, "All stops").tap();
  await button(page, `${classicStops[12].title}, Completed stop`).tap();
  await expect(page.getByRole("heading", { name: classicStops[12].title, exact: true })).toBeVisible();
  await button(page, "Switch profile: Moss").click();
  await button(page, "Fern").click();
  await openMap(page);
  await expect(current(page, classicStops[4].title)).toBeDisabled();
  await expect(page.getByTestId("continue-journey")).toBeDisabled();
  const saved = await page.evaluate(readProgress);
  expect(saved.profiles.map(profile => profile.journey.cursor)).toEqual([4, classicStops.length]);
  await button(page, "Switch profile: Fern").click();
  await button(page, "Moss").click();
  await openMap(page);
  await button(page, "Replay adventure").tap();
  await expect(current(page, journeyStops[0].title)).toBeVisible();
  const replayed = await page.evaluate(readProgress);
  expect(replayed.profiles[0].journey).toEqual(saved.profiles[0].journey);
  expect(replayed.profiles[1].history).toEqual(saved.profiles[1].history);
  expect(replayed.profiles[1].journey.run).toBe(saved.profiles[1].journey.run + 1);
});
