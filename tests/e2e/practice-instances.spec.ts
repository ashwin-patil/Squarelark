import { expect, test, type Page } from "@playwright/test";
import { beginPractice, ensureDailyPuzzles } from "../../src/learning";
import { generatePracticeQuestion } from "../../src/practiceVariants";
import { gateTest, grownups } from "../fixtures/grownups";
import { openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play, start, visit } from "../fixtures/recall";

test.use({ timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const question = (activityId: string) => {
  const request = { activityId, contentVersion: 1, generatorVersion: 1, seed: 0 } as const;
  const first = generatePracticeQuestion(request);
  return generatePracticeQuestion(request, new Set([first.key]));
};

test("#138 AC-03: a live Daily warm-up keeps its changed target and help across midnight offline", { tag: "@offline" },
  async ({ page, context }) => {
    await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
    await openForOfflinePlay(page);
    await page.evaluate(seedProgress, play(explorer(), "place-01"));
    await page.reload();
    await openPractice(page, "Daily Puzzles");
    await button(page, "Start puzzles").click();
    await expect(page.locator(".instruction")).toHaveText("Find b3 in the patch, then check.");
    await button(page, "Get a hint").click();
    await expect(page.locator(".hint-message")).toContainText("Follow file b until you reach rank 3.");
    const pinned = (await page.evaluate(readProgress)).profiles[0].puzzles!["2028-02-29"];
    expect(pinned.questions).toMatchObject([{ activityId: "place-01", seed: 1 }]);
    await expectOfflineReady(page);
    await context.setOffline(true);
    await page.clock.setFixedTime(new Date("2028-03-01T12:00:00Z"));
    await page.reload();
    await openPractice(page, "Daily Puzzles");
    await expect(page.getByText(/This is your saved set from another day/)).toBeVisible();
    await button(page, "Start puzzles").click();
    await button(page, "Show me").click();
    await expect(square(page, "b3")).toHaveAccessibleName(/highlighted goal/);
    await square(page, "b3").click();
    await button(page, "Check selection").click();
    await expect(button(page, "Next puzzle")).toBeVisible();
    const profile = (await page.evaluate(readProgress)).profiles[0];
    expect(profile.history.at(-1)).toMatchObject({ question: pinned.questions![0], assistance: "demonstrated",
      localDate: "2028-03-01", puzzle: { day: "2028-02-29", position: 0 } });
    expect(profile.stars.awards.filter(a => a.subject === "place-01@1")).toHaveLength(2);
  });

test("#138 AC-03: Vision avoids a spoken square and grades the displayed marker, not its catalog id", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(seedProgress, play(explorer(), "parent-vision-a4", visit, { visionMode: "parent" }));
  await page.reload();
  await openPractice(page, "Vision practice");
  await button(page, "Start round").click();
  await expect(page.getByRole("heading", { name: "Find b8" })).toBeVisible();
  await square(page, "a4").click();
  await expect(page.getByText(/That was a4/)).toBeVisible();
  await button(page, "Get a hint").click();
  await expect(square(page, "b1")).toHaveAccessibleName(/highlighted file label/);
  await square(page, "b8").click();
  await expect(page.getByRole("heading", { name: "Marker placed on b8!" })).toBeVisible();
  await expect(square(page, "b8")).toHaveAccessibleName(/marker placed/);
  const profile = (await page.evaluate(readProgress)).profiles[0];
  expect(profile.history.at(-1)).toMatchObject({ activityId: "vision-a4", question: { seed: 1 }, title: "Vision practice: b8" });
  expect(profile.vision.round?.questions).toEqual([profile.history.at(-1)?.question]);
});

test("#138 AC-03: a favorite skill pins a new path before play and keeps it on reload", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  const state = play(play(play(explorer(), "move-knight-02"), "move-knight-04"), "move-knight-03");
  await page.goto("/");
  await page.evaluate(seedProgress, state);
  await page.reload();
  await button(page, "Practice").click();
  await page.getByLabel("Practice by").selectOption("skill");
  await page.getByLabel("Pick a skill").selectOption("movement.knight");
  await button(page, "Quick Play").click();
  await expect(button(page, "Start activity")).toBeVisible();
  const checkpoint = (await page.evaluate(readProgress)).profiles[0].practice!;
  expect(checkpoint.questions?.[0]).toMatchObject({ activityId: "move-knight-02", seed: 3 });
  await page.reload();
  await button(page, "Practice").click();
  await button(page, "Start activity").click();
  await expect(page.locator(".instruction")).toHaveText("Draw an L-shaped ribbon from b7 to d8.");
  for (const s of ["b7", "c7", "d7", "d8"]) await square(page, s).click();
  await button(page, "Check path").click();
  await expect(page.getByText(/knight followed the path to d8/)).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.at(-1)).toMatchObject({
    question: checkpoint.questions![0], practiceSetId: checkpoint.id, diagnostic: "solved",
  });
});

test("#138 AC-03: Read the Move uses the new SAN, hint and legal move on a revisit", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(seedProgress, play(explorer(), "notation-pawns-02"));
  await page.reload();
  await openPractice(page, "Read the Move");
  await button(page, "The d-file start Revisit").click();
  await expect(page.getByLabel("Notation to read")).toHaveText("b4");
  await button(page, "Get a hint").click();
  await button(page, "Show me").click();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await square(page, "b2").tap();
  await square(page, "b4").tap();
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.at(-1)).toMatchObject({
    question: { activityId: "notation-pawns-02", seed: 1 }, diagnostic: "solved", assistance: "demonstrated",
  });
});

test("#138 AC-03: Lab observes, hides, checks and replays the same new rook", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(seedProgress, play(explorer(), "vision-lab-rebuild-01"));
  await page.reload();
  await openPractice(page, "Vision practice");
  await button(page, "Chess Vision Lab").click();
  await page.getByRole("button", { name: /^Camera Owl: One rook Revisit/ }).click();
  for (const replay of [false, true]) {
    if (replay) await button(page, "Replay board").click();
    await button(page, "Look at the board").click();
    await expect(square(page, "a2")).toHaveAccessibleName(/white rook/);
    await expect(square(page, "b2")).not.toHaveAccessibleName(/white rook/);
    await button(page, "Hide the board").click();
    await expect(square(page, "a2")).not.toHaveAccessibleName(/white rook/);
    await button(page, "White rook").click();
    await square(page, "a2").click();
    await button(page, "Check answer").click();
    await expect(page.getByRole("heading", { name: "Nicely explored!" })).toBeVisible();
  }
  const profile = (await page.evaluate(readProgress)).profiles[0];
  expect(profile.history.map(e => e.question?.seed)).toEqual([undefined, 1, 1]);
  expect(profile.standaloneQuestions).toBeUndefined();
  expect(profile.stars.awards.filter(a => a.subject === "vision-lab-rebuild-01@1")).toHaveLength(2);
});

gateTest("#136 AC-01/02/04: an offline puzzle keeps its prompt, answer and help through backup restore and replay",
  { tag: "@offline" }, async ({ page, context }, info) => {
    const initial = explorer();
    const state = ensureDailyPuzzles(initial, initial.activeId!, start, visit.sessionId, question);
    const open = () => openPractice(page, "Daily Puzzles");
    const check = async (target: string) => {
      await square(page, target).click();
      await button(page, "Check selection").click();
    };
    await page.clock.setFixedTime(new Date(`${start}T12:00:00Z`));
    await openForOfflinePlay(page);
    await page.evaluate(seedProgress, state);
    await page.reload();
    await open();
    await button(page, "Start puzzles").click();
    await square(page, "d4").click();
    await button(page, "Next puzzle").click();
    await expect(page.locator(".instruction")).toHaveText("Find b3 in the patch, then check.");
    await check("b4");
    await expect(page.getByText(/Have another look. Match the file/)).toBeVisible();
    await button(page, "Get a hint").click();
    const hint = page.locator(".hint-message");
    await expect(hint).toContainText("Follow file b until you reach rank 3.");
    await button(page, "Back to Daily Puzzles").click();
    const before = await page.evaluate(readProgress);
    await grownups(page);
    const download = page.waitForEvent("download");
    await button(page, "Download backup").click();
    const path = info.outputPath("synthetic-practice.json");
    await (await download).saveAs(path);
    await expectOfflineReady(page);
    await context.setOffline(true);
    await page.reload();
    await open();
    await button(page, "Resume puzzles").click();
    await expect(hint).toContainText("Follow file b until you reach rank 3.");
    await button(page, "Show me").click();
    await expect(hint).toContainText("Look for b3.");
    await expect(square(page, "b3")).toHaveAccessibleName(/highlighted goal/);
    await check("b3");
    await expect(page.getByText("You lit the lantern on b3.", { exact: true })).toBeVisible();
    await button(page, "Back to Daily Puzzles").click();
    await grownups(page);
    await page.getByLabel("Select backup to restore").setInputFiles(path);
    await button(page, "Confirm replace all").click();
    await button(page, "Scout").click();
    await open();
    const restored = (await page.evaluate(readProgress)).profiles[0];
    expect(restored.puzzles).toEqual(before.profiles[0].puzzles);
    expect(restored.history).toEqual(before.profiles[0].history);
    await button(page, "Resume puzzles").click();
    await expect(page.locator(".instruction")).toHaveText("Find b3 in the patch, then check.");
    await expect(hint).toContainText("Follow file b until you reach rank 3.");
    await check("b3");
    await button(page, "Next puzzle").click();
    await expect(page.locator(".instruction")).toHaveText("Find b8 on the full board, then check.");
    await check("b8");
    await button(page, "Finish puzzles").click();
    const finished = await page.evaluate(readProgress);
    expect(finished.profiles[0].history.map(e => [e.question?.seed, e.assistance])).toEqual([
      [undefined, "demonstrated"], [1, "independent"], [1, "hinted"], [1, "independent"],
    ]);
    await button(page, "Replay puzzles").click();
    await square(page, "d4").click();
    await button(page, "Next puzzle").click();
    await check("b3");
    await button(page, "Next puzzle").click();
    await check("b8");
    await button(page, "Finish puzzles").click();
    expect(await page.evaluate(readProgress)).toEqual(finished);
  });

test("#136 AC-03/04: a generated knight trace and its demonstration survive interruption and unscored replay", async ({ page }) => {
  const initial = explorer();
  const state = beginPractice(initial, initial.activeId!, ["move-knight-02"], question);
  const enter = async () => {
    await button(page, "Practice").click();
    await button(page, "Start activity").click();
    await expect(page.locator(".instruction")).toHaveText("Draw an L-shaped ribbon from a7 to c8.");
  };
  const solve = async (path: string[]) => {
    for (const position of path) await square(page, position).click();
    await button(page, "Check path").click();
    await expect(page.getByText(/knight followed the path to c8/)).toBeVisible();
    await button(page, "Continue").click();
  };
  await page.goto("/");
  await page.evaluate(seedProgress, state);
  await page.reload();
  await enter();
  await button(page, "Get a hint").click();
  await button(page, "Show me").click();
  await expect(page.locator(".hint-message")).toContainText(/Follow a7, .*c8/);
  await page.reload();
  await enter();
  await expect(page.locator(".hint-message")).toContainText(/Follow a7, .*c8/);
  await solve(["a7", "b7", "c7", "c8"]);
  const finished = (await page.evaluate(readProgress)).profiles[0];
  expect(finished.history).toMatchObject([{ title: "Trace the knight's path", assistance: "demonstrated", question: { seed: 1 } }]);
  await button(page, "Replay this set").click();
  await expect(button(page, "Start activity")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].practice?.replayCursor).toBe(0);
  await page.reload();
  await enter();
  await solve(["a7", "a8", "b8", "c8"]);
  const replayed = (await page.evaluate(readProgress)).profiles[0];
  expect(replayed.history).toEqual(finished.history);
  expect(replayed.stars).toEqual(finished.stars);
});
