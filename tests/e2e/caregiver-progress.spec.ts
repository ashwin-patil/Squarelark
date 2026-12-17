import { expect, test, type Page } from "@playwright/test";
import { curriculum } from "../../src/curriculumMap";
import { missionById } from "../../src/engine";
import { beginPractice, createProfile, exportBackup } from "../../src/learning";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play } from "../fixtures/recall";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const past = { today: "2025-02-28", sessionId: "earlier-visit" };
const missed = "move-knight-02";

async function grownups(page: Page) {
  await button(page, "Grown-ups").click();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").click();
}

async function setup(page: Page, offline = false) {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  if (offline) {
    await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
    await page.evaluate(() => new Promise<void>(resolve => {
      if (navigator.serviceWorker.controller) resolve();
      else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
    }));
  }
  const first = play(explorer(), missed, past, { outcome: "bad-trace" });
  const recorded = play(first, "parent-vision-a4", past, { visionMode: "parent" });
  const scoutId = recorded.activeId!;
  const state = createProfile(beginPractice(recorded, scoutId, ["bishop-01"]), "Fern", "frog");
  await page.evaluate(seedProgress, state);
  await page.reload();
  await expect(button(page, "Switch profile: Fern")).toBeVisible();
  return state;
}

test("SQ-16 AC-02: new and returning profiles get their own reasons and targeted practice", async ({ page }, testInfo) => {
  const state = await setup(page);
  const scout = state.profiles[0];
  await grownups(page);
  await expect(page.getByRole("heading", { name: "Skill progress for Fern" })).toBeVisible();
  await expect(page.getByText("Not enough recorded practice yet to describe skill readiness.")).toBeVisible();
  await expect(button(page, "See why in the journal")).toHaveCount(0);

  await button(page, "Switch profile: Fern").click();
  await button(page, "Scout").click();
  await grownups(page);
  const skills = page.getByRole("region", { name: "Skill progress for Scout" });
  await expect(skills).toContainText("Another day is a chance to try again.");
  await expect(skills).not.toContainText("a4");
  await expect(skills).not.toContainText("Vision");
  await testInfo.attach("Caregiver skill progress", { body: await skills.screenshot(), contentType: "image/png" });
  await skills.getByRole("button", { name: "See why in the journal" }).click();
  await expect(page.getByRole("heading", { name: "Skill journal entry" })).toBeFocused();
  await expect(page.locator(".history-list li")).toHaveCount(1);
  await expect(page.locator(".history-list li")).toContainText(missionById(missed).title);

  await grownups(page);
  await button(page, "Pause play").click();
  await expect(button(page, "Practise Knight")).toBeDisabled();
  await expect(button(page, "See why in the journal")).toBeEnabled();
  await button(page, "Resume play").click();
  await button(page, "Practise Knight").click();
  await expect(page.getByLabel("Pick a skill")).toHaveValue("movement.knight");
  await button(page, "Quick Play").click();
  await expect(page.getByRole("heading", { name: "Replace this unfinished set?" })).toBeVisible();
  await button(page, "Keep current set").click();
  expect((await page.evaluate(readProgress)).profiles[0].practice).toEqual(scout.practice);

  await grownups(page);
  await button(page, "Practise Knight").click();
  await button(page, "Quick Play").click();
  await button(page, "Replace saved set").click();
  await button(page, "Start activity").click();
  await expect(page.getByText(/Practice Playground · Activity 1 of/)).toBeVisible();
  const saved = (await page.evaluate(readProgress)).profiles[0];
  expect(saved).toMatchObject({ journey: scout.journey, history: scout.history });
  const checkpoint = saved.practice!;
  expect(checkpoint.id).not.toBe(scout.practice?.id);
  expect(checkpoint.activityIds.map(activityId => curriculum.lookup({ activityId, contentVersion: 1 }).conceptId))
    .toEqual(checkpoint.activityIds.map(() => "movement.knight"));
});

test("SQ-16 AC-02: offline restore and deletion replace only the intended caregiver views", async ({ page, context }) => {
  const state = await setup(page, true);
  const [scout] = state.profiles;
  await context.setOffline(true);
  await page.reload();
  await grownups(page);
  await expect(page.getByRole("heading", { name: "Skill progress for Fern" })).toBeVisible();
  await page.getByLabel("Select backup to restore").setInputFiles({
    name: "caregiver-fixture.json", mimeType: "application/json",
    buffer: Buffer.from(exportBackup({ ...state, profiles: [scout], activeId: scout.id })),
  });
  await expect(page.getByRole("heading", { name: "Replace all explorers?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Skill progress for Fern" })).toBeVisible();
  await button(page, "Confirm replace all").click();
  await button(page, "Scout").click();
  await grownups(page);
  await expect(page.getByRole("heading", { name: "Skill progress for Scout" })).toBeVisible();
  await expect(button(page, "See why in the journal")).toBeVisible();
  await button(page, "Delete explorer").click();
  await button(page, "Confirm delete").click();
  await expect(page.getByTestId("create-profile")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles).toEqual([]);
});
