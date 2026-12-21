import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const rookCard = "Camera Owl: One rook";
const rookId = "vision-lab-rebuild-01";

async function createExplorer(page: Page, name: string) {
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await expect(heading(page, "Your next stop")).toBeVisible();
}

async function openLab(page: Page) {
  await openPractice(page, "Vision practice");
  await button(page, "Chess Vision Lab").click();
  await expect(heading(page, "Chess Vision Lab")).toBeVisible();
}

function labCard(page: Page, title: string) {
  return page.getByRole("button", { name: new RegExp(`^${title} `) });
}

async function hideRook(page: Page) {
  await button(page, "Look at the board").click();
  await expect(square(page, "b2")).toHaveAccessibleName(/white rook/);
  await button(page, "Hide the board").click();
  await expect(square(page, "b2")).toHaveAccessibleName(/^b2, (light|dark) square$/);
}

test.use({ reducedMotion: "reduce" });

test("SQ-18 AC-02: saved Lab rewards are visible, narrated, and acknowledgeable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperties(window, {
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      speechSynthesis: { value: {
        getVoices: () => [{ lang: "en-US", localService: true }],
        speak: (utterance: SpeechSynthesisUtterance) => Reflect.set(window, "labSpeech", utterance.text),
        cancel: () => undefined,
      } },
    });
  });
  await page.goto("/");
  await createExplorer(page, "Reward scout");
  await openLab(page);
  await labCard(page, rookCard).click();
  await hideRook(page);
  await button(page, "White rook").click();
  await square(page, "b2").click();
  await expect(page.getByRole("list", { name: "New explorer rewards" })).toHaveCount(0);
  await button(page, "Check answer").click();
  const updates = page.getByRole("list", { name: "New explorer rewards" });
  await expect(updates).toContainText(/\+\d+ Lark Stars/);
  await expect(updates).toContainText("New daily sticker");
  await button(page, "Listen").click();
  expect(await page.evaluate(() => Reflect.get(window, "labSpeech"))).toMatch(/Lark Stars.*New daily sticker/);
  await button(page, "Reveal daily sticker").click();
  await button(page, "Close sticker").click();
  await expect(page.getByText("In your sticker book")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].viewedPrizeIds).toHaveLength(1);
});

test("SQ-18 AC-02: refreshing after a save conflict keeps newly saved help through replay", async ({ page, context }) => {
  await page.goto("/");
  await createExplorer(page, "Refresh scout");
  await openLab(page);
  await labCard(page, rookCard).click();
  await hideRook(page);
  const other = await context.newPage();
  await other.goto("/");
  await openLab(other);
  await labCard(other, rookCard).click();
  await hideRook(other);
  await button(other, "Show me").click();
  await expect(heading(other, "Look together")).toBeVisible();
  await other.close();

  const solve = async () => {
    await button(page, "White rook").click();
    await square(page, "b2").click();
    await button(page, "Check answer").click();
  };
  await solve();
  await expect(page.getByText(/Change not saved\. Another tab/)).toBeVisible();
  await button(page, "Read latest saved progress").click();
  await button(page, "Retry saving this action").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Replay board").click();
  await hideRook(page);
  await solve();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === rookId).map(event => event.assistance))
    .toEqual(["demonstrated", "demonstrated"]);
});

test("SQ-18 AC-02: the visible moved rook is not the answer", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Change scout");
  await openLab(page);
  await labCard(page, "Find the change: First look").click();
  await button(page, "Look at the board").click();
  await expect(square(page, "d2")).toHaveAccessibleName(/white rook/);
  await button(page, "Change the board").click();
  await expect(page.getByText("Pick the square where the piece started, before it moved.")).toBeVisible();
  await expect(square(page, "d2")).toHaveAccessibleName(/^d2, (light|dark) square$/);
  await expect(square(page, "d5")).toHaveAccessibleName(/white rook/);
  await square(page, "d5").press("Enter");
  await expect(page.locator("[data-answer], .square-check")).toHaveCount(0);
  await button(page, "Check answer").press("Enter");
  await expect(page.getByText("Not quite. Look again and try a different answer.")).toBeVisible();
  await expect(square(page, "d5").locator('[data-answer="wrong"]')).toBeVisible();
  await square(page, "d2").press("Enter");
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await button(page, "Check answer").press("Enter");
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await expect(square(page, "d2").locator('[data-answer="correct"]')).toBeVisible();
});

test("SQ-18 AC-02: voluntarily reveal and hide, rebuild by keyboard without audio, then replay with a demonstration", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Lab scout");
  await openLab(page);
  await labCard(page, rookCard).click();
  await expect(heading(page, "Ready to look?")).toBeVisible();
  await expect(square(page, "b2")).toHaveCount(0);
  await button(page, "Look at the board").press("Enter");
  await expect(square(page, "b2")).toHaveAccessibleName(/white rook/);
  await square(page, "b2").press("ArrowLeft");
  await expect(square(page, "a2")).toBeFocused();
  await expect(square(page, "b2")).toHaveAccessibleName(/white rook/);
  await button(page, "Hide the board").press("Enter");
  await expect(square(page, "b2")).toHaveAccessibleName(/^b2, (light|dark) square$/);
  await button(page, "White rook").press("Enter");
  await expect(square(page, "a8")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  for (let rank = 8; rank > 2; rank--) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(square(page, "b2")).toHaveAccessibleName(/white rook/);
  await button(page, "Check answer").press("Enter");
  await expect(heading(page, "Nicely explored!")).toBeFocused();
  await button(page, "Replay board").click();
  await hideRook(page);
  await button(page, "Show me").click();
  await expect(heading(page, "Look together")).toBeVisible();
  await expect(square(page, "b2")).toHaveAccessibleName(/white rook/);
  await button(page, "Try the board").click();
  await expect(square(page, "b2")).toHaveAccessibleName(/^b2, (light|dark) square$/);
  await button(page, "White rook").click();
  await square(page, "b2").click();
  await button(page, "Check answer").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === rookId).map(event => [event.outcome, event.assistance]))
    .toEqual([["completed", "independent"], ["completed", "demonstrated"]]);
  expect(profile.vision.round).toBeNull();
});

test("SQ-18 AC-02: interruption forgets placements but retains help for only the active explorer", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Owl scout");
  await openLab(page);
  await labCard(page, rookCard).click();
  await hideRook(page);
  await button(page, "Get a hint").click();
  await expect(page.getByText(/^Hint: Look for the rook's row/)).toBeVisible();
  await button(page, "White rook").click();
  await square(page, "b2").click();
  await page.reload();
  await openLab(page);
  await labCard(page, rookCard).click();
  await hideRook(page);
  await expect(page.getByText(/^Hint: Look for the rook's row/)).toBeVisible();
  await expect(button(page, "Check answer")).toBeDisabled();
  const evidence = (await page.evaluate(readProgress)).profiles.find(profile => profile.name === "Owl scout");
  expect(evidence?.history).toHaveLength(0);
  expect(evidence?.pendingHelp[rookId]).toBe("hinted");
  await button(page, "Switch profile: Owl scout").click();
  await createExplorer(page, "Rook scout");
  await openLab(page);
  await labCard(page, rookCard).click();
  await hideRook(page);
  await expect(button(page, "Get a hint")).toBeEnabled();
  await expect(page.getByText(/^Hint:/)).toHaveCount(0);
  await button(page, "White rook").click();
  await square(page, "b2").click();
  await button(page, "Check answer").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  const profiles = (await page.evaluate(readProgress)).profiles;
  expect(profiles.find(profile => profile.name === "Owl scout")?.completed[rookId]).toBeUndefined();
  expect(profiles.find(profile => profile.name === "Rook scout")?.completed[rookId]).toBe("independent");
});

test("SQ-18 AC-02: play is blocked while paused and a changed board works offline after resuming", async ({ page, context }) => {
  await page.goto("/");
  await createExplorer(page, "Offline scout");
  await expect(page.getByTestId("offline-status")).toContainText("Ready for offline", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await button(page, "Grown-ups").click();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").click();
  const topics = page.getByRole("group", { name: "Familiar topics" });
  await expect(topics.getByRole("checkbox", { name: "Read the Move" })).toBeVisible();
  await expect(topics.getByRole("checkbox", { name: "Chess Vision Lab" })).toHaveCount(0);
  await button(page, "Pause play").click();
  await expect(page.getByText("Play paused.", { exact: true })).toBeVisible();
  await openLab(page);
  await expect(labCard(page, rookCard)).toBeDisabled();
  await button(page, "Grown-ups").click();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").click();
  await button(page, "Resume play").click();
  await expect(page.getByText("Play resumed.", { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await openLab(page);
  await labCard(page, "Find the change: The blinking lantern").click();
  await button(page, "Look at the board").click();
  await expect(square(page, "b4")).toHaveAccessibleName(/black bishop/);
  await button(page, "Change the board").click();
  await expect(square(page, "b4")).toHaveAccessibleName(/^b4, (light|dark) square$/);
  await square(page, "b4").click();
  await button(page, "Check answer").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.completed["vision-lab-change-03"]).toBe("independent");
  expect(profile.vision.round).toBeNull();
});

test("SQ-18 AC-02: text board descriptions and a flipped keyboard board preserve the same choices", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Pattern scout");
  await openLab(page);
  await labCard(page, "Pattern Twins: Turn the pawn pair").click();
  await expect(button(page, "Choose pattern A")).toHaveAccessibleDescription(/black pawn on f6/);
  await expect(button(page, "Choose pattern B")).toHaveAccessibleDescription(/black pawn on f4/);
  await expect(page.getByText(/^white pawn on c3;/)).toBeVisible();
  await expect(button(page, "Choose pattern A").getByText(/^black pawn on f6;/)).toBeVisible();
  await expect(button(page, "Choose pattern C").getByText(/^white pawn on f6;/)).toBeVisible();
  await button(page, "Choose pattern A").press("Enter");
  await button(page, "Check answer").press("Enter");
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to Vision Lab").click();
  await labCard(page, "Ghost Moves: Jump between pieces").click();
  const board = page.getByRole("group", { name: "Chessboard, Black-facing" });
  await expect(board.locator("[data-square]").first()).toHaveAttribute("data-square", "h1");
  await square(page, "h2").press("ArrowRight");
  await expect(square(page, "g2")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Check answer").press("Enter");
  await expect(square(page, "g2")).toHaveAccessibleName(/black knight/);
});
