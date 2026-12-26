import { writeFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { isFluency, movementPaths, solution, targetSquares, visionTargets, type Mission } from "../../src/engine";
import { isVisionJourneyStop, journeyStops } from "../../src/journey";
import { beginPractice, createProfile, emptyState } from "../../src/learning";
import { awardDetails } from "../../src/stars";
import { readProgress, seedProgress } from "../fixtures/progress";

const viewports = [
  { width: 320, height: 568 }, { width: 360, height: 800 }, { width: 390, height: 844 },
  { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1024, height: 768 },
];

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const pawnClue = (page: Page) => page.getByText("Look for a small round head on a short base.");

async function inViewport(target: Locator, label: string) {
  const bounds = await target.evaluate(element => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    const viewport = window.visualViewport;
    const x = viewport?.offsetLeft ?? 0;
    const y = viewport?.offsetTop ?? 0;
    return {
      left, top, right, bottom, width, height, x, y,
      vw: viewport?.width ?? window.innerWidth,
      vh: viewport?.height ?? window.innerHeight,
    };
  });
  expect.soft(
    bounds.width > 0 && bounds.height > 0 && bounds.left >= bounds.x && bounds.top >= bounds.y &&
      bounds.right <= bounds.x + bounds.vw && bounds.bottom <= bounds.y + bounds.vh,
    `${label}: ${JSON.stringify(bounds)}`,
  ).toBe(true);
  return bounds;
}

type ViewportBounds = Awaited<ReturnType<typeof inViewport>>;

async function openFirstLesson(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Fern");
  await page.getByTestId("create-profile").tap();
  await page.getByTestId("continue-journey").tap();
  await expect(page.getByRole("heading", { name: "Meet the pawn", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
}

async function tracePawnWithKeyboard(page: Page) {
  await expect(page.getByRole("heading", { name: "Pawn parcel path", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Listen")).toBeFocused();
  await page.keyboard.press("Tab");
  for (const [index, square] of ["d2", "d3", "d4"].entries()) {
    if (index > 0) await page.keyboard.press("ArrowUp");
    const cell = page.getByTestId(`square-${square}`);
    await expect(cell).toBeFocused();
    await inViewport(cell, `focused ${square} is visible`);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Tab");
  await expect(button(page, "Check path")).toBeFocused();
}

async function checkResult(page: Page, next: string) {
  const result = page.locator(".success");
  const heading = result.getByRole("heading");
  await expect(heading).toBeFocused();
  await inViewport(heading, "focused result heading");
  await inViewport(button(page, next), "continue");
  await inViewport(button(page, "Done for now"), "stop");
}

async function playStop(page: Page, stop: Mission) {
  const tapSquare = (square: string) => page.getByTestId(`square-${square}`).tap();
  if (stop.kind === "piece") {
    await button(page, stop.answer[0].toUpperCase() + stop.answer.slice(1)).first().tap();
  } else if (stop.kind === "movement" && !isFluency(stop)) {
    const targets = targetSquares(stop);
    if (stop.objective === "trace") {
      for (const square of movementPaths(stop, targets[0])[0]) await tapSquare(square);
      await button(page, "Check path").tap();
    } else {
      for (const square of targets) await tapSquare(square);
      await button(page, "Check selection").tap();
    }
  } else if (stop.kind === "coordinate" || stop.kind === "danger") {
    for (const square of targetSquares(stop)) await tapSquare(square);
    if (stop.kind === "danger" || !stop.guided || stop.objective !== "square") {
      await button(page, "Check selection").tap();
    }
  } else {
    const steps = solution(stop);
    if (!steps?.length) throw new Error(`Missing a playable route for ${stop.id}`);
    for (const step of steps) {
      if ("pass" in step) await button(page, "Pass turn").tap();
      else {
        await tapSquare(step.from);
        await tapSquare(step.to);
      }
    }
  }
}

test("AC-01/02: pawn and distractor precede teaching, and both result actions fit", async ({ page }) => {
  await page.setViewportSize(viewports[1]);
  await openFirstLesson(page);
  const pawn = button(page, "Pawn").first();
  const distractor = button(page, "Queen").first();
  const choices = page.getByRole("group", { name: "Piece choices" });
  const clue = pawnClue(page);
  await inViewport(pawn, "pawn before scrolling");
  await inViewport(distractor, "distractor before scrolling");
  await expect(pawn).toBeEnabled();
  await expect(distractor).toBeEnabled();
  await expect(choices.getByRole("button")).toHaveCount(6);
  await page.screenshot({ path: test.info().outputPath("choices.png") });
  const clueBox = await inViewport(clue, "shape clue before scrolling");
  const choicesBox = await inViewport(choices, "all six choices before scrolling");
  expect.soft(clueBox.bottom, "shape clue sits above the choices").toBeLessThanOrEqual(choicesBox.top);
  const order = await clue.evaluate(element => {
    const group = element.closest(".lesson-layout")?.querySelector("[aria-label='Piece choices']");
    return !!group && Boolean(element.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  await test.info().attach("clue and choices", {
    body: JSON.stringify({ clue: clueBox, choices: choicesBox, clueFirst: order }), contentType: "application/json",
  });
  expect.soft(order, "shape clue precedes the choices in reading order").toBe(true);
  await expect(button(page, "Listen")).toBeVisible();
  await distractor.tap();
  await expect(page.locator(".feedback")).not.toBeEmpty();
  await page.getByText("How this works", { exact: true }).press("Enter");
  await expect(page.locator(".lesson-guide .rule-book")).toHaveAttribute("open", "");
  await pawn.tap();
  await checkResult(page, "Next: Pawn parcel path");
  await page.screenshot({ path: test.info().outputPath("recognition-result.png") });
  const rewards = page.getByRole("list", { name: "New explorer rewards" });
  await expect(rewards).toContainText("+10 Lark Stars");
  await inViewport(rewards.getByRole("listitem").filter({ hasText: /\+\d+ Lark Stars/ }), "earned stars");
  const reveal = button(page, "Reveal daily sticker");
  await expect(reveal).toBeVisible();
  await inViewport(reveal, "optional daily sticker before scrolling");
  await expect(rewards).toContainText("Little Explorer");
  await expect(page.getByText("You found it after another try.")).toBeVisible();
  await expect(button(page, "Close sticker")).toHaveCount(0);
  await button(page, "Done for now").press("Enter");
  await expect(button(page, "Pawn parcel path, Current stop, recommended next")).toHaveAttribute("aria-current", "step");
});

test("AC-02: both actions fit at all 43 results on the new explorer route", async ({ page }, testInfo) => {
  test.slow();
  await page.setViewportSize(viewports[1]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFirstLesson(page);
  const result = page.locator(".success");
  const primary = result.locator(".primary");
  const done = result.getByRole("button", { name: "Done for now", exact: true });
  const starFeedback = page.getByRole("list", { name: "New explorer rewards" })
    .getByRole("listitem").filter({ hasText: /\+\d+ Lark Stars/ });
  const measurements: {
    label: string; heading: ViewportBounds; next: ViewportBounds; stopAction: ViewportBounds;
    stars: number; starBounds: ViewportBounds; completionCredit: { subject: string; points: number }[];
  }[] = [];
  expect((await page.evaluate(readProgress)).profiles[0].stars.awards).toHaveLength(0);
  let awardCount = 0;
  let sawRank = false;
  let sawTransition = false;
  for (const stop of journeyStops) {
    const markers = isVisionJourneyStop(stop) ? visionTargets.slice(0, 4) : [];
    for (let marker = 0; marker < Math.max(1, markers.length); marker++) {
      const label = `${stop.id}${markers.length ? ` ${markers[marker]}` : ""}`;
      const boardId = markers.length ? `vision-${markers[marker]}` : stop.id;
      await test.step(label, async () => {
        if (isVisionJourneyStop(stop)) {
          await expect(page.getByRole("heading", { name: `Find ${markers[marker]}`, exact: true })).toBeVisible();
          await page.getByTestId(`square-${markers[marker]}`).tap();
        } else {
          await expect(page.getByRole("heading", { name: stop.title, exact: true }).first()).toBeVisible();
          await playStop(page, stop);
        }
        await expect(result.getByRole("heading"), label).toBeFocused();
        const heading = await inViewport(result.getByRole("heading"), `${label}: success`);
        const next = await inViewport(primary, `${label}: continuation or replay`);
        const stopAction = await inViewport(done, `${label}: Done for now`);
        const profile = (await page.evaluate(readProgress)).profiles[0];
        const awards = awardDetails(profile, awardCount);
        // Each result on this fresh route is a distinct first solve, including each Vision marker.
        const completionCredit = awards.filter(award => award.reason === "completion")
          .map(({ subject, points }) => ({ subject, points }));
        expect(completionCredit, `${label}: first-completion credit`).toEqual([{ subject: `${boardId}@1`, points: 5 }]);
        const stars = awards.reduce((total, award) => total + award.points, 0);
        awardCount = profile.stars.awards.length;
        await expect(starFeedback, `${label}: saved Stars feedback`).toHaveText(`+${stars} Lark Stars`);
        const starBounds = await inViewport(starFeedback, `${label}: earned Stars`);
        measurements.push({ label, heading, next, stopAction, stars, starBounds, completionCredit });
        if (!sawRank && await result.getByRole("listitem").filter({ hasText: /New Lark Star rank:/ }).count()) {
          sawRank = true;
          await page.screenshot({ path: testInfo.outputPath("rank-result.png") });
        }
        if (!sawTransition && await result.getByText(/^The path now winds into/).count()) {
          sawTransition = true;
          await page.screenshot({ path: testInfo.outputPath("transition-result.png") });
        }
        if (isVisionJourneyStop(stop) && marker === 0) {
          await page.screenshot({ path: testInfo.outputPath("vision-result.png") });
        }
        if (stop === journeyStops.at(-1)) {
          await expect(primary).toHaveText("Replay adventure");
          await expect(result.getByText("You explored the whole Journey! That celebrates your practice, not a chess level.")).toBeVisible();
          await page.screenshot({ path: testInfo.outputPath("final-result.png") });
          await done.tap();
        } else {
          await expect(primary).toHaveText(/^(Next:|Keep going)/);
          await primary.tap();
        }
      });
    }
  }
  const path = testInfo.outputPath("43-result-rectangles.json");
  await writeFile(path, JSON.stringify(measurements, null, 2));
  await testInfo.attach("43 result rectangles", { path, contentType: "application/json" });
  expect(measurements).toHaveLength(43);
  expect(sawRank).toBe(true);
  expect(sawTransition).toBe(true);
  await expect(result).toHaveCount(0);
});

test("AC-03 review: Practice trace header fits at 673x500", async ({ page }) => {
  await page.setViewportSize({ width: 673, height: 500 });
  await page.goto("/");
  const state = createProfile(emptyState(), "Fern", "frog");
  await page.evaluate(seedProgress, beginPractice(state, state.profiles[0].id, ["move-pawn-01"]));
  await page.reload();
  await button(page, "Practice").tap();
  await button(page, "Start activity").tap();
  await expect(page.getByRole("heading", { name: "Pawn parcel path", exact: true })).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const back = await inViewport(button(page, "Back to Practice Playground"), "Practice Back");
  const listen = await inViewport(button(page, "Listen"), "Practice Listen");
  const frame = await inViewport(page.locator(".board-frame"), "Practice board frame");
  await inViewport(button(page, "Check path"), "Practice Check path");
  await test.info().attach("header bounds", { body: JSON.stringify({ back, listen, frame }), contentType: "application/json" });
  expect.soft(back.right, "Back does not overlap Listen").toBeLessThanOrEqual(listen.left);
  expect.soft(frame.right, "Back stays beside the board").toBeLessThanOrEqual(back.left);
  await page.screenshot({ path: test.info().outputPath("practice-header.png") });
  await button(page, "Back to Practice Playground").tap();
  await expect(page.getByRole("heading", { name: "Practice Playground", exact: true })).toBeVisible();
});

for (const viewport of [{ width: 667, height: 375 }, { width: 568, height: 320 }]) {
  for (const motion of ["no-preference", "reduce"] as const) {
    for (const input of ["keyboard", "touch"] as const) {
      test(`AC-03 review: short trace remains playable at ${viewport.width}x${viewport.height} (${motion}, ${input})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ reducedMotion: motion });
        await openFirstLesson(page);
        await button(page, "Pawn").first().tap();
        await button(page, "Next: Pawn parcel path").tap();
        await expect(page.getByRole("heading", { name: "Pawn parcel path", exact: true })).toBeFocused();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        const pawnSquare = page.getByTestId("square-d2");
        const size = await pawnSquare.evaluate(element => {
          const { width, height } = element.getBoundingClientRect();
          return { width, height };
        });
        await page.screenshot({ path: test.info().outputPath("short-board-entry.png") });
        await test.info().attach("starting cell", { body: JSON.stringify(size), contentType: "application/json" });
        expect(Math.min(size.width, size.height), `starting cell: ${JSON.stringify(size)}`).toBeGreaterThanOrEqual(32);
        const check = button(page, "Check path");
        if (input === "keyboard") {
          // WebKit can reveal the target after focusin but before a later locator measurement.
          const focusLog = await page.evaluateHandle(() => {
            const entries: { name: string; top: number; bottom: number; y: number; vh: number; scrollY: number }[] = [];
            document.addEventListener("focusin", ({ target }) => {
              if (!(target instanceof HTMLButtonElement)) return;
              const { top, bottom } = target.getBoundingClientRect();
              const y = window.visualViewport?.offsetTop ?? 0;
              const vh = window.visualViewport?.height ?? window.innerHeight;
              entries.push({ name: target.dataset.square ?? target.innerText.trim(), top, bottom, y, vh, scrollY });
            });
            return entries;
          });
          await tracePawnWithKeyboard(page);
          await inViewport(check, "Tab brings Check path into view");
          const entries = await focusLog.jsonValue();
          await test.info().attach("keyboard focus bounds", { body: JSON.stringify(entries), contentType: "application/json" });
          expect(entries.map(entry => entry.name)).toEqual(["Listen", "d2", "d3", "d4", "Check path"]);
          for (const entry of entries) {
            expect.soft(entry.top >= entry.y && entry.bottom <= entry.y + entry.vh, `at focusin: ${JSON.stringify(entry)}`).toBe(true);
          }
          await expect(check).toBeEnabled();
          await page.keyboard.press("Enter");
        } else {
          for (const square of ["d2", "d3", "d4"]) {
            const cell = page.getByTestId(`square-${square}`);
            await cell.scrollIntoViewIfNeeded();
            await inViewport(cell, `touchable ${square} after scrolling`);
            await cell.tap();
          }
          await check.scrollIntoViewIfNeeded();
          await inViewport(check, "touchable Check path after scrolling");
          await expect(check).toBeEnabled();
          await page.screenshot({ path: test.info().outputPath("short-check.png") });
          await check.tap();
        }
        await expect(page.locator(".success").getByRole("heading")).toBeFocused();
        await inViewport(button(page, "Next: One step to the picnic"), "short trace continuation");
        await inViewport(button(page, "Done for now"), "short trace stop");
      });
    }
  }
}

for (const viewport of viewports) {
  for (const motion of ["no-preference", "reduce"] as const) {
    test(`AC-03: first board fits at ${viewport.width}x${viewport.height} (${motion})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: motion });
      await openFirstLesson(page);
      await inViewport(pawnClue(page), "pawn shape clue before scrolling");
      await inViewport(button(page, "Pawn").first(), "pawn before scrolling");
      await inViewport(button(page, "Queen").first(), "distractor before scrolling");
      await button(page, "Pawn").first().tap();
      await button(page, "Next: Pawn parcel path").tap();
      await expect(page.getByRole("heading", { name: "Pawn parcel path", exact: true })).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      const frame = page.locator(".board-frame");
      const check = button(page, "Check path");
      await inViewport(frame, "complete frame before scrolling");
      await inViewport(page.getByTestId("square-d2"), "starting pawn before scrolling");
      await inViewport(check, "Check path before scrolling");
      const alignment = await frame.evaluate(element => {
        const outer = element.getBoundingClientRect();
        const inner = element.querySelector(".board")!.getBoundingClientRect();
        return {
          left: inner.left - outer.left, right: outer.right - inner.right,
          top: inner.top - outer.top, bottom: outer.bottom - inner.bottom,
          squareError: Math.abs(inner.width - inner.height),
        };
      });
      expect.soft(alignment.left).toBeCloseTo(alignment.right, 0);
      expect.soft(alignment.top).toBeCloseTo(alignment.bottom, 0);
      expect.soft(alignment.squareError).toBeLessThan(1);
      expect.soft(await frame.evaluate(element => {
        const outer = element.getBoundingClientRect();
        const stage = element.closest(".play-stage")!.getBoundingClientRect();
        return Math.abs((outer.left + outer.right) - (stage.left + stage.right));
      }), "frame is centered within its stage").toBeLessThan(1);
      await page.screenshot({ path: test.info().outputPath("board-entry.png") });
      if (motion === "reduce") {
        for (const square of ["d2", "d3", "d4"]) await page.getByTestId(`square-${square}`).tap();
      } else {
        await tracePawnWithKeyboard(page);
      }
      await expect(check).toBeEnabled();
      await inViewport(check, "enabled Check path after tracing");
      if (motion === "reduce") await check.tap();
      else await page.keyboard.press("Enter");
      await checkResult(page, "Next: One step to the picnic");
    });
  }
}
