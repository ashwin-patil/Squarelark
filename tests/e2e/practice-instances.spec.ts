import { expect, test, type Page } from "@playwright/test";
import { beginPractice, ensureDailyPuzzles } from "../../src/learning";
import { generatePracticeQuestion } from "../../src/practiceVariants";
import { openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, start, visit } from "../fixtures/recall";

test.use({ timezoneId: "UTC" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const question = (activityId: string) => {
  const request = { activityId, contentVersion: 1, generatorVersion: 1, seed: 0 } as const;
  const first = generatePracticeQuestion(request);
  return generatePracticeQuestion(request, new Set([first.key]));
};

async function backups(page: Page) {
  await button(page, "Grown-ups").click();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").click();
}

test("#136 AC-01/02/04: an offline puzzle keeps its prompt, answer and help through backup restore and replay",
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
    await backups(page);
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
    await backups(page);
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
