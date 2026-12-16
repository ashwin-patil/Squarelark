import { expect, test, type Page } from "@playwright/test";
import { journeyStops, isVisionJourneyStop } from "../../src/journey";
import { beginVision, createProfile, emptyState, recordEvent, type RecordInput } from "../../src/learning";
import { seedProgress } from "../fixtures/progress";
import { catalog, visionRoundIds, worldDefinitions, worldFor } from "../../src/engine";
import { notationMove, notationQuestion } from "../../src/notation";

function event(activityId: string, sessionId: string, more: Partial<RecordInput> = {}): RecordInput {
  return {
    id: crypto.randomUUID(), activityId, sessionId, outcome: "completed", assistance: "independent",
    now: new Date("2026-12-16T12:00:00Z"), ...more,
  };
}

async function seedJourney(page: Page, cursor: number) {
  let state = createProfile(emptyState(), "Scout", "owl");
  const profileId = state.activeId!;
  for (let index = 0; index < cursor; index++) {
    const stop = journeyStops[index];
    if (isVisionJourneyStop(stop)) {
      state = beginVision(state, profileId);
      const round = state.profiles[0].vision.round!;
      for (const [marker, activityId] of visionRoundIds(round.index).entries()) {
        state = recordEvent(state, profileId, event(activityId, `vision-${round.id}`, {
          visionRoundId: round.id, visionMode: "round",
          ...(marker === 3 ? { journeyPosition: index } : {}),
        }));
      }
    } else state = recordEvent(state, profileId, event(stop.id, `journey-${index}`, { journeyPosition: index }));
  }
  await page.evaluate(seedProgress, state);
}

test("a new explorer stops, completes a world detour and resumes the next journey lesson after reload", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const heading = (name: string) => page.getByRole("heading", { name, exact: true });
  await page.goto("/");
  await page.getByRole("textbox").fill("Fern");
  await page.getByTestId("create-profile").click();
  await expect(heading("Follow the lanterns")).toHaveCount(1);
  await expect(page.getByTestId("continue-adventure")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("today-one-journey-action.png") });
  await page.getByTestId("continue-journey").tap();
  await expect(heading("Follow the lanterns")).toBeVisible();
  for (const square of ["c2", "c3", "c4"]) await page.getByTestId(`square-${square}`).tap();
  await button("Check selection").tap();
  await expect(button("Next: The lantern row")).toBeVisible();
  await button("Done for now").tap();
  const current = button("The lantern row, Current stop, recommended next");
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(page.locator('[aria-current="step"]')).toHaveCount(1);

  await page.getByRole("navigation", { name: "Field guide sections" }).getByRole("button", { name: "Explore worlds" }).click();
  await page.getByRole("button", { name: /^The lantern row / }).click();
  for (const square of ["c6", "d6", "e6"]) await page.getByTestId(`square-${square}`).press("Enter");
  await button("Check selection").press("Enter");
  await button("Continue").click();
  await expect(button("The lantern row Revisit")).toBeVisible();
  await page.reload();
  await expect(page.locator(".journey-entry").getByRole("heading")).toHaveText("The lantern row");
  await button("Journey map").click();
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(page.locator('[aria-current="step"]')).toHaveCount(1);
  await current.press("Enter");
  await expect(heading("The lantern row")).toBeVisible();
  await expect(button("Back to journey")).toBeVisible();
});

test("journey Vision advertises the next marker until marker four, including swipe and reload", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const status = (stop: string) => button(`${stop}, Current stop, recommended next`);
  const success = page.locator(".success");
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, 4);
  await page.reload();
  await button("Journey map").click();
  await expect(status("Vision practice")).toBeVisible();
  await status("Vision practice").click();
  for (const [index, square] of ["a4", "b4", "h8", "f2"].entries()) {
    await expect(page.getByText(`Vision practice · Marker ${index + 1} of 4`, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Find ${square}`, exact: true })).toBeVisible();
    await page.getByTestId(`square-${square}`).tap();
    await expect(success.getByRole("heading")).toHaveText(`Marker placed on ${square}!`);
    if (index < 3) {
      const marker = `Marker ${index + 2} of 4`;
      await expect(success).toContainText(`Next in this round: ${marker}.`);
      await expect(success).not.toContainText("A pawn called e4");
      await expect(success).not.toContainText("Stop complete");
      const next = button(`Next: ${marker}`);
      await expect(next).toBeVisible();
      if (index === 0) {
        await success.screenshot({ path: test.info().outputPath("vision-next-marker.png") });
        const crossing = success.locator(".journey-crossing");
        const touch = { pointerType: "touch", isPrimary: true, pointerId: 7, button: 0, clientY: 100 };
        await crossing.dispatchEvent("pointerdown", { ...touch, buttons: 1, clientX: 250 });
        await crossing.dispatchEvent("pointerup", { ...touch, buttons: 0, clientX: 100 });
      } else if (index === 1) {
        await page.reload();
        await button("Journey map").click();
        await expect(status("Vision practice")).toBeVisible();
        await status("Vision practice").click();
      } else await next.click();
    } else {
      await expect(success).toContainText("Stop complete");
      await expect(success).toContainText("A pawn called e4");
      await expect(button("Next: A pawn called e4")).toBeVisible();
      await button("Done for now").click();
      await expect(status("A pawn called e4")).toBeVisible();
    }
  }
});

test("the castle adds one distinct tower per world and preserves pennant and badge windows", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  let state = createProfile(emptyState(), "Scout", "owl");
  const id = state.activeId!;
  const complete = (activity: string, session: string) => {
    state = recordEvent(state, id, event(activity, session));
  };
  for (let step = 0; step <= 7; step++) {
    const count = Math.min(step, 6);
    if (count > 0) {
      const world = worldDefinitions[count - 1];
      const mission = catalog.find(m => worldFor(m.kind) === world.name && m.kind !== "notation")!;
      complete(mission.id, "castle");
      if (count === 3) {
        for (const [i, knight] of ["knight-01", "knight-02", "knight-03"].entries()) complete(knight, i ? "return" : "castle");
      }
    }
    await page.evaluate(seedProgress, state);
    await page.reload();
    await page.getByRole("button", { name: "Treasure room", exact: true }).click();
    const castle = page.getByRole("img", { name: `Your castle with ${count} trail ${count === 1 ? "tower" : "towers"}, ${count >= 3 ? "1 lit badge windows and a golden pennant" : "0 lit badge windows"}`, exact: true });
    await expect(castle).toBeVisible();
    const towers = castle.locator("g[transform]");
    await expect(towers).toHaveCount(count);
    await expect(castle.locator('path[fill="#e8aa41"]')).toHaveCount(count >= 3 ? 1 : 0);
    await expect(castle.locator("rect")).toHaveCount(10);
    await expect(castle.locator('rect[fill="#ffd46e"]')).toHaveCount(count >= 3 ? 1 : 0);
    if (step === 6) {
      const positions = await towers.evaluateAll(nodes => nodes.map(node => {
        const bounds = node.getBoundingClientRect();
        return { x: bounds.x, width: bounds.width };
      }).sort((a, b) => a.x - b.x));
      expect(positions.every((p, index) => p.width > 0 && (index === 0 || p.x >= positions[index - 1].x + positions[index - 1].width))).toBe(true);
      await castle.screenshot({ path: test.info().outputPath("castle-six-towers.png") });
    }
  }
});

test("the saved journey map crosses from Read the Move into Piece Parade only after deliberate input", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, 8);
  await page.reload();
  await page.getByRole("button", { name: "Journey map", exact: true }).click();
  const stop = journeyStops[8];
  if (stop.kind !== "notation") throw new Error("Expected the route to enter a notation stage here.");
  await expect(page.getByRole("button", { name: `${stop.title}, Current stop, recommended next` })).toBeVisible();
  await expect(page.locator(".journey-length-note")).toContainText("4 stops");
  await expect(page.getByRole("button", { name: "Continue anyway", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Done for now", exact: true }).click();
  await expect(page.getByRole("button", { name: "Continue adventure", exact: true })).toBeVisible();
  await page.getByTestId("continue-journey").click();

  const move = notationMove(stop);
  await page.getByTestId(`square-${move.from}`).click();
  await page.getByTestId(`square-${move.to}`).click();
  const question = notationQuestion(stop);
  if (question) await page.getByRole("button", { name: question.answer, exact: true }).click();
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  await expect(page.locator(".journey-crossing")).toContainText("Piece Parade");
  await expect(page.getByRole("button", { name: /^Next: Meet the pawn/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();

  const crossing = page.locator(".success .journey-crossing");
  await crossing.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 7, button: 0, buttons: 1, clientX: 250, clientY: 100 });
  await crossing.dispatchEvent("pointerup", { pointerType: "touch", isPrimary: true, pointerId: 7, button: 0, buttons: 0, clientX: 250, clientY: 180 });
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();

  await page.getByRole("button", { name: /^Next: Meet the pawn/ }).dispatchEvent("pointerdown", {
    pointerType: "touch", isPrimary: true, pointerId: 8, button: 0, buttons: 1, clientX: 250, clientY: 100,
  });
  await page.getByRole("button", { name: /^Next: Meet the pawn/ }).dispatchEvent("pointerup", {
    pointerType: "touch", isPrimary: true, pointerId: 8, button: 0, buttons: 0, clientX: 100, clientY: 100,
  });
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  await crossing.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 9, button: 0, buttons: 1, clientX: 250, clientY: 100 });
  await crossing.dispatchEvent("pointerup", { pointerType: "touch", isPrimary: true, pointerId: 9, button: 0, buttons: 0, clientX: 100, clientY: 100 });
  await expect(page.getByRole("heading", { name: "Meet the pawn" })).toBeVisible();
});
