import { expect, test, type Page } from "@playwright/test";
import { beginPractice, beginVision, createProfile, emptyState, ensureAdventure, type LearningState } from "../../src/learning";
import { readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openPractice(page: Page) {
  await button(page, "Practice").click();
  await expect(page.getByRole("heading", { name: "Practice Playground" })).toBeVisible();
}

async function waitForOfflineControl(page: Page) {
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
}

async function setup(page: Page, { twoProfiles = false, waitForFirstControl = false } = {}) {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  if (waitForFirstControl) await waitForOfflineControl(page);
  let state = createProfile(emptyState(), "Scout", "owl");
  const id = state.activeId!;
  state = beginVision(ensureAdventure(state, id, "2028-02-28"), id);
  if (twoProfiles) state = { ...createProfile(state, "Fern", "frog"), activeId: id };
  await page.evaluate(seedProgress, state);
  await page.reload();
  await openPractice(page);
  return state.profiles[0];
}

async function pickSkill(page: Page, id: string) {
  await page.getByLabel("Practice by").selectOption("skill");
  await page.getByLabel("Pick a skill").selectOption(id);
  await button(page, "Quick Play").click();
  await button(page, "Start activity").click();
}

test("SQ-34 AC-03: both Practice choices use the actual activity count and preserve time estimates", async ({ page }) => {
  await setup(page);
  await page.getByLabel("Practice by").selectOption({ label: "Favorite skill" });
  const skill = page.getByLabel("Pick a skill");
  const picker = page.getByRole("region", { name: "Practice Playground" });
  await skill.selectOption({ label: "Meet the pawn" });
  await expect(picker.getByText("1 activity", { exact: true })).toHaveCount(2);
  await expect(picker.getByText(/about \d+ minutes/)).toHaveCount(0);
  await page.getByLabel("Practice by").selectOption({ label: "Suggestion" });
  await expect(picker.getByText("5 activities · about 5 minutes", { exact: true })).toBeVisible();
  await expect(picker.getByText("9 activities · about 10 minutes", { exact: true })).toBeVisible();
});

test("AC-02: leaving and reloading preserves a checkpoint and keeps explorers separate", async ({ page }) => {
  const original = await setup(page, { twoProfiles: true });
  await pickSkill(page, "movement.bishop");
  await button(page, "Get a hint").click();
  for (const square of ["f6", "e5", "d4", "c3", "b2"]) await page.getByTestId(`square-${square}`).tap();
  await button(page, "Check path").click();
  await button(page, "Continue").click();
  await expect(page.getByText("1 of 4 activities complete")).toBeVisible();
  await button(page, "Back to Adventure").click();
  await page.reload();
  await openPractice(page);
  await expect(page.getByText("1 of 4 activities complete")).toBeVisible();
  await button(page, "Resume practice").click();
  await expect(page.getByText("Practice Playground · Activity 2 of 4")).toBeVisible();
  await button(page, "Back to Practice Playground").click();
  await button(page, "Switch profile: Scout").click();
  await page.getByRole("button", { name: /Fern/ }).click();
  await openPractice(page);
  await expect(button(page, "Resume practice")).toHaveCount(0);
  await expect(button(page, "Quick Play")).toBeVisible();
  const [scout, fern] = (await page.evaluate(readProgress)).profiles;
  expect(scout).toMatchObject({
    adventure: original.adventure, vision: original.vision, journey: original.journey,
    history: [{ activityId: "move-bishop-02", assistance: "hinted", outcome: "completed" }],
  });
  expect(fern.practice).toBeUndefined();
  expect(fern.history).toEqual([]);
});

test("AC-02: Practice notation resumes a saved board and advances after the record answer", async ({ page }) => {
  await setup(page);
  await pickSkill(page, "notation.numbers");
  const first = (await page.evaluate(readProgress)).profiles[0].practice!;
  await expect(page.getByText("Practice Playground · Activity 1 of 3")).toBeVisible();
  await expect(page.getByLabel("Notation to read")).toHaveText("1... e5");
  await button(page, "Back to Practice Playground").click();
  await expect(page.getByText("0 of 3 activities complete")).toBeVisible();
  await button(page, "Start activity").click();
  await expect(page.getByLabel("Notation to read")).toHaveText("1... e5");
  await page.getByTestId("square-e7").tap();
  await page.getByTestId("square-e5").tap();
  await expect(page.getByRole("heading", { name: "Whose move did you just play?" })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].practice).toEqual(first);
  await button(page, "Black, move 1").click();
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  await button(page, "Continue").click();
  await expect(page.getByText("1 of 3 activities complete")).toBeVisible();
  const saved = (await page.evaluate(readProgress)).profiles[0];
  expect(saved.history).toMatchObject([
    { activityId: "notation-numbers-02", diagnostic: "progress", practiceSetId: first.id },
    { activityId: "notation-numbers-02", diagnostic: "solved", practiceSetId: first.id },
  ]);
  expect(saved.practice).toEqual({ ...first, completedEventIds: [saved.history[1].id] });
  await button(page, "Resume practice").click();
  await expect(page.getByText("Practice Playground · Activity 2 of 3")).toBeVisible();
  await expect(page.getByLabel("Notation to read")).toHaveText("2. Nf3");
});

test("AC-02: retry saves the same attempt once; a completed offline replay is intentional", async ({ page, context }) => {
  await setup(page, { waitForFirstControl: true });
  await pickSkill(page, "recognition.bishop");
  await button(page, "Get a hint").click();
  const before = await page.evaluate(readProgress);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: LearningState) {
      IDBObjectStore.prototype.put = put;
      document.body.dataset.failedId = value.profiles[0].history.at(-1)!.id;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await button(page, "Bishop").click();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
  const id = await page.locator("body").getAttribute("data-failed-id");
  await button(page, "Retry saving this action").click();
  await button(page, "Continue").click();
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();
  const finished = (await page.evaluate(readProgress)).profiles[0];
  expect(finished.practice?.completedEventIds).toEqual([id]);
  expect(finished.history).toMatchObject([{ id, outcome: "completed", assistance: "hinted" }]);
  await waitForOfflineControl(page);
  await context.setOffline(true);
  await page.reload();
  await openPractice(page);
  await button(page, "Replay this set").press("Enter");
  await expect(page.getByRole("heading", { name: "Practice Playground" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Start activity")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Bishop").click();
  await button(page, "Continue").click();
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();
  const replayed = (await page.evaluate(readProgress)).profiles[0];
  expect(replayed.practice?.id).not.toBe(finished.practice?.id);
  expect(replayed.history).toHaveLength(2);
  expect(replayed.history[1]).toMatchObject({ activityId: "piece-03", outcome: "completed", assistance: "independent" });
  expect(replayed.history[1].id).not.toBe(id);
  expect(replayed.completed).toEqual(finished.completed);
});

test("AC-02: Read Latest rejects a pending turn from a replaced set on the same board", async ({ page }) => {
  await setup(page);
  await pickSkill(page, "recognition.bishop");
  const before = await page.evaluate(readProgress), id = before.activeId!;
  const replacement = beginPractice(before, id, ["piece-03"]);
  replacement.revision++;
  await page.evaluate(seedProgress, replacement);
  await button(page, "Bishop").click();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  await button(page, "Read latest saved progress").click();
  await expect(page.getByRole("heading", { name: "Practice Playground" })).toBeVisible();
  await expect(button(page, "Retry saving this action")).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(replacement);
});

for (const [assistance, prompt] of [["hinted", "A little hint:"], ["demonstrated", "Let’s look together:"]] as const) {
  test(`AC-02: Read Latest restores ${assistance} help saved in another tab for the same Practice turn`, async ({ page, context }) => {
    await setup(page);
    await pickSkill(page, "movement.bishop");
    const other = await context.newPage();
    await other.goto("/");
    await openPractice(other);
    await button(other, "Start activity").click();
    await button(other, "Get a hint").click();
    if (assistance === "demonstrated") await button(other, "Show me").click();
    await expect(other.getByText(prompt, { exact: true })).toBeVisible();
    const saved = await other.evaluate(readProgress);
    expect(saved.profiles[0].pendingHelp["move-bishop-02"]).toBe(assistance);

    for (const square of ["f6", "e5", "d4", "c3", "b2"]) await page.getByTestId(`square-${square}`).tap();
    await button(page, "Check path").click();
    await expect(page.getByText(/Change not saved/)).toBeVisible();
    await expect(button(page, "Retry saving this action")).toBeVisible();
    await button(page, "Read latest saved progress").click();
    await expect(page.getByText("0 of 4 activities complete")).toBeVisible();
    await button(page, "Start activity").click();
    await expect(page.getByText("Practice Playground · Activity 1 of 4")).toBeVisible();
    await expect(page.getByText(prompt, { exact: true })).toBeVisible();
    await expect(button(page, "Show me")).toHaveCount(assistance === "hinted" ? 1 : 0);
    await expect(button(page, "Retry saving this action")).toHaveCount(0);
    expect(await page.evaluate(readProgress)).toEqual(saved);
  });
}

test("AC-02: Read Latest keeps a Practice turn open when help did not change for its board", async ({ page }) => {
  await setup(page);
  await pickSkill(page, "recognition.bishop");
  const saved = await page.evaluate(readProgress);
  const [profile] = saved.profiles;
  expect(profile.pendingHelp["piece-03"]).toBeUndefined();
  await page.evaluate(seedProgress, {
    ...saved, revision: saved.revision + 1,
    profiles: [{ ...profile, pendingHelp: { "piece-03": "independent", "move-bishop-02": "hinted" } }],
  });
  await button(page, "Bishop").click();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  await button(page, "Read latest saved progress").click();
  await expect(page.getByText(/Change not saved/)).toHaveCount(0);
  await expect(page.getByText("Practice Playground · Activity 1 of 1")).toBeVisible();
  await expect(button(page, "Retry saving this action")).toBeVisible();
});

test("AC-01: an unfinished set can be deliberately replaced without losing help or progress", async ({ page }) => {
  await setup(page);
  await pickSkill(page, "movement.bishop");
  await button(page, "Get a hint").click();
  await expect(button(page, "Show me")).toBeVisible();
  await button(page, "Back to Practice Playground").click();
  const before = await page.evaluate(readProgress);

  async function chooseReplacement() {
    await button(page, "Choose a new set").click();
    await page.getByLabel("Practice by").selectOption("skill");
    await page.getByLabel("Pick a skill").selectOption("recognition.bishop");
    await button(page, "Quick Play").click();
    await expect(button(page, "Replace saved set")).toBeVisible();
  }
  await chooseReplacement();
  await button(page, "Keep current set").click();
  expect(await page.evaluate(readProgress)).toEqual(before);
  await chooseReplacement();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await button(page, "Replace saved set").click();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  expect(await page.evaluate(readProgress)).toEqual(before);
  await button(page, "Keep current set").click();
  await expect(page.getByText("0 of 4 activities complete")).toBeVisible();

  await chooseReplacement();
  await button(page, "Replace saved set").click();
  await expect(page.getByText("0 of 1 activity complete")).toBeVisible();
  const [prior] = before.profiles, [next] = (await page.evaluate(readProgress)).profiles;
  expect(next.practice?.id).not.toBe(prior.practice?.id);
  expect(next.practice?.activityIds).toEqual(["piece-03"]);
  expect(next).toMatchObject({
    history: prior.history, pendingHelp: prior.pendingHelp, journey: prior.journey, adventure: prior.adventure, vision: prior.vision,
  });
});

test("AC-02: Read Latest closes a stale picker and exposes the other tab's checkpoint", async ({ page, context }) => {
  await setup(page);
  await pickSkill(page, "recognition.bishop");
  await button(page, "Bishop").click();
  await button(page, "Continue").click();
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();

  const other = await context.newPage();
  await other.goto("/");
  await openPractice(other);
  await button(page, "Choose a new set").click();
  await button(other, "Choose a new set").click();
  await pickSkill(other, "movement.bishop");
  for (const square of ["f6", "e5", "d4", "c3", "b2"]) await other.getByTestId(`square-${square}`).tap();
  await button(other, "Check path").click();
  await button(other, "Continue").click();
  await expect(other.getByText("1 of 4 activities complete")).toBeVisible();
  const current = (await other.evaluate(readProgress)).profiles[0].practice!;

  await button(page, "Quick Play").click();
  await expect(page.getByText(/Change not saved/)).toBeVisible();
  await button(page, "Read latest saved progress").click();
  await expect(page.getByText("1 of 4 activities complete")).toBeVisible();
  await expect(button(page, "Quick Play")).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0].practice).toEqual(current);
  await button(page, "Resume practice").click();
  await expect(page.getByText("Practice Playground · Activity 2 of 4")).toBeVisible();
});

test("AC-01: keyboard focus follows the picker, confirmation question and checkpoint", async ({ page }) => {
  await setup(page);
  const playground = page.getByRole("heading", { name: "Practice Playground" });
  const confirmation = page.getByRole("heading", { name: "Replace this unfinished set?" });
  await button(page, "Quick Play").press("Enter");
  await expect(playground).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Start activity")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Choose a new set")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(playground).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Practice by")).toBeFocused();
  await button(page, "Quick Play").press("Enter");
  await expect(confirmation).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Replace saved set")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Keep current set")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(playground).toBeFocused();
  await button(page, "Choose a new set").press("Enter");
  await expect(playground).toBeFocused();
  await button(page, "Big Adventure").press("Enter");
  await expect(confirmation).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Replace saved set")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(playground).toBeFocused();
  await expect(page.getByText("0 of 9 activities complete")).toBeVisible();
});
