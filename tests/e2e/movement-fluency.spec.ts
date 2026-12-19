import { expect, test, type Page } from "@playwright/test";
import { openJournal, openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play } from "../fixtures/recall";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const title = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const card = (page: Page, name: string) => page.locator(".mission-link").filter({ has: page.getByText(name, { exact: true }) });

async function createExplorer(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Fluency scout");
  await page.getByTestId("create-profile").tap();
  await expect(title(page, "Your next stop")).toBeVisible();
}

async function openBoard(page: Page, world: RegExp, name: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: world }).tap();
  await card(page, name).tap();
  await expect(title(page, name)).toBeVisible();
}

async function draw(page: Page, path: string[]) {
  await square(page, path[0]).scrollIntoViewIfNeeded();
  for (const [index, coordinate] of path.entries()) {
    const box = await square(page, coordinate).boundingBox();
    if (!box) throw new Error(`Missing board square: ${coordinate}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    if (!index) await page.mouse.down();
  }
  await page.mouse.up();
}

async function recordSpeech(page: Page, available = true) {
  await page.addInitScript(available => {
    class TestUtterance {
      onend?: () => void;

      constructor(public text: string) {}
    }
    Object.defineProperties(window, {
      SpeechSynthesisUtterance: { value: TestUtterance },
      speechSynthesis: { value: {
        getVoices: () => available ? [{ lang: "en-US", localService: true }] : [],
        speak: (utterance: TestUtterance) => {
          document.documentElement.dataset.spoken = utterance.text;
          utterance.onend?.();
        },
        cancel: () => {},
      } },
    });
  }, available);
}

test.use({ reducedMotion: "reduce" });

test("SQ-17 AC-02: replay a guide, revise a touched knight shortcut, and save one assisted solve", async ({ page }) => {
  await createExplorer(page);
  const name = "Draw one jump";
  await openBoard(page, /Jumping Island/, name);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await button(page, "Replay guide").tap();
  await expect(page.getByText(/Follow the gold path/)).toBeVisible();
  await square(page, "b1").tap();
  await square(page, "c3").tap();
  await button(page, "Check path").tap();
  await expect(page.getByText(/That ribbon does not fit/)).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);

  await button(page, "Clear path").tap();
  await draw(page, ["b1", "b2", "b3", "c3"]);
  await expect(page.getByText("Ribbon: b1 → b2 → b3 → c3", { exact: true })).toBeVisible();
  await button(page, "Check path").tap();
  await expect(title(page, "Nicely explored!")).toBeFocused();
  await expect(square(page, "c3")).toHaveAccessibleName(/white knight/);
  await button(page, "Continue").tap();
  await expect(card(page, name)).toContainText("Revisit");
  await openJournal(page, "tap");
  const solve = page.locator(".history-list li").filter({ hasText: name }).filter({ hasText: "Completed" });
  await expect(solve).toHaveCount(1);
  await expect(solve).toContainText("With a demonstration");
  await expect(solve).toContainText("Skills: Knight movement");
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === "fluency-knight-copy")
    .map(event => [event.outcome, event.assistance, event.skills])).toEqual([
    ["practice", "demonstrated", ["movement-knight"]],
    ["completed", "demonstrated", ["movement-knight"]],
  ]);
});

test("SQ-17 AC-02: flip a crowded Black pawn board and revise a keyboard answer after saved help", async ({ page }) => {
  await createExplorer(page);
  const name = "One step or a capture";
  await openBoard(page, /Chess Playground/, name);
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await button(page, "Get a hint").tap();
  await expect(page.getByText(/The pawn can stop on the empty square ahead/)).toBeVisible();
  await page.reload();
  await openBoard(page, /Chess Playground/, name);
  await expect(page.getByText(/The pawn can stop on the empty square ahead/)).toBeVisible();
  await button(page, "Black-facing").tap();
  const flipped = page.getByRole("group", { name: "Chessboard, Black-facing" });
  await expect(flipped.locator("[data-square]").first()).toHaveAttribute("data-square", "h1");
  await expect(square(page, "b7")).toHaveAccessibleName(/black pawn/);
  await square(page, "b6").tap();
  await square(page, "a6").tap();
  await button(page, "Check selection").tap();
  await expect(page.getByText(/You can revise your answer/)).toBeVisible();
  await square(page, "a6").tap();
  await square(page, "b7").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "c6")).toBeFocused();
  await page.keyboard.press("Enter");
  await button(page, "Check selection").press("Enter");
  await expect(title(page, "Nicely explored!")).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.completed["fluency-pawn-short-start"]).toBe("hinted");
  expect(profile.history.filter(event => event.activityId === "fluency-pawn-short-start")
    .map(event => [event.outcome, event.assistance, event.skills])).toEqual([
    ["practice", "hinted", ["movement-pawn"]],
    ["completed", "hinted", ["movement-pawn"]],
  ]);
});

test("SQ-17 AC-02: use two real knight landings on an unfamiliar board without arrows or extra completion", async ({ page }) => {
  await createExplorer(page);
  await openBoard(page, /Jumping Island/, "Two jumps to e5");
  await expect(page.getByTestId("answer-arrow")).toHaveCount(0);
  await square(page, "b8").tap();
  await square(page, "d7").tap();
  await expect(page.getByText("First landing: d7. Now choose the second landing.")).toBeVisible();
  await expect(square(page, "d7")).toHaveAccessibleName(/black knight/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await square(page, "e5").tap();
  await expect(title(page, "Nicely explored!")).toBeVisible();
  await expect(square(page, "e5")).toHaveAccessibleName(/black knight/);
  expect((await page.evaluate(readProgress)).profiles[0].history).toMatchObject([
    { activityId: "fluency-knight-two-jumps", outcome: "completed", assistance: "independent", skills: ["movement-knight"] },
  ]);
});

test("SQ-30 AC-01: the straight track stays neutral on entry and reopening", async ({ page }) => {
  await recordSpeech(page);
  await createExplorer(page);
  const mystery = "Mystery Footprints: the straight track";
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).tap();
  const section = page.getByRole("region", { name: "Mystery Footprints" });
  await expect(section).toContainText(mystery);
  await expect(section).not.toContainText(/rook/i);
  for (const revisit of [false, true]) {
    if (revisit) await expect(card(page, mystery)).toContainText("Revisit");
    await card(page, mystery).tap();
    await expect(title(page, mystery)).toBeVisible();
    await expect(square(page, "a1")).not.toHaveAccessibleName(/rook/i);
    await expect(page.getByTestId("chess-companion")).toHaveCount(0);
    expect((await page.locator("main").ariaSnapshot()).match(/\brook\b/gi)).toEqual(["Rook"]);
    await page.locator("html").evaluate(element => element.removeAttribute("data-spoken"));
    await button(page, "Listen").press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-spoken", /hidden piece can reach a4/);
    await expect(page.locator("html")).not.toHaveAttribute("data-spoken", /rook/i);
    await button(page, "Rook").tap();
    await expect(title(page, "Nicely explored!")).toBeVisible();
    await button(page, "Continue").tap();
  }
  await card(page, "Along the rank").tap();
  await expect(page.getByTestId("chess-companion")).toContainText(/rook.*straight/i);
});

test("SQ-30 AC-01: favorite piece and preselected skill save no identity puzzles", async ({ page }) => {
  const past = { today: "2025-02-28", sessionId: "earlier-visit" };
  const started = play(explorer(), "fluency-rook-copy", past);
  const state = play(started, "move-rook-02", past, { outcome: "bad-trace" });
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await page.evaluate(seedProgress, state);
  await page.reload();
  await button(page, "Practice").tap();
  await page.getByLabel("Practice by").selectOption("piece");
  await page.getByLabel("Pick a piece").selectOption("rook");
  const checkSaved = async () => {
    const saved = (await page.evaluate(readProgress)).profiles[0].practice;
    expect(saved?.activityIds).toEqual(expect.arrayContaining([expect.stringMatching(/^move-rook-/)]));
    expect(saved?.activityIds).not.toContain("fluency-rook-footprints");
    return saved?.id;
  };
  await button(page, "Big Adventure").tap();
  await expect(button(page, "Start activity")).toBeVisible();
  const original = await checkSaved();

  await button(page, "Grown-ups").tap();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").tap();
  await button(page, "Practise Rook").tap();
  await expect(page.getByLabel("Practice by")).toHaveValue("skill");
  await expect(page.getByLabel("Pick a skill")).toHaveValue("movement.rook");
  await button(page, "Quick Play").tap();
  await button(page, "Replace saved set").tap();
  await expect(button(page, "Start activity")).toBeVisible();
  expect(await checkSaved()).not.toBe(original);
});

test("SQ-30 AC-02: keyboard and touch selection remain distinct from demonstrated answers", async ({ page, browserName }, testInfo) => {
  if (browserName === "chromium") await page.emulateMedia({ forcedColors: "active" });
  await createExplorer(page);
  await openBoard(page, /Royal Village/, "Mystery Footprints: more than one answer");
  const choices = page.getByRole("group", { name: "Mystery piece choices" });
  const pawn = choices.getByRole("button", { name: "Pawn", exact: true });
  const queen = choices.getByRole("button", { name: "Queen", exact: true });
  const rook = choices.getByRole("button", { name: "Rook", exact: true });
  await pawn.press("Space");
  await button(page, "Get a hint").tap();
  await expect(rook).toHaveAttribute("aria-pressed", "false");
  await expect(rook.getByText("Shown", { exact: true })).toHaveCount(0);
  await button(page, "Show me").tap();
  for (const option of [queen, rook]) {
    await expect(option.getByText("Shown", { exact: true })).toBeVisible();
    await expect(option).toHaveAccessibleDescription("Shown by the guide");
    await expect(option.getByText("Selected", { exact: true })).toHaveCount(0);
    await expect(option).toHaveAttribute("aria-pressed", "false");
  }
  await expect(pawn).toHaveAttribute("aria-pressed", "true");
  await expect(pawn.getByText("Selected", { exact: true })).toBeVisible();
  await expect(pawn.getByText("Shown", { exact: true })).toHaveCount(0);

  await rook.tap();
  await expect(rook).toHaveAttribute("aria-pressed", "true");
  await expect(rook.getByText("Selected", { exact: true })).toBeVisible();
  await choices.screenshot({ path: testInfo.outputPath("rook-shown-and-selected.png") });
  await queen.focus();
  await page.keyboard.press("Tab");
  await expect(rook).toBeFocused();
  await expect(rook).toHaveCSS("outline-offset", "3px");
  await page.keyboard.press("Enter");
  await expect(rook).toHaveAttribute("aria-pressed", "false");
  await expect(rook.getByText("Selected", { exact: true })).toHaveCount(0);
  await expect(rook.getByText("Shown", { exact: true })).toBeVisible();
  await choices.screenshot({ path: testInfo.outputPath("rook-shown-not-selected.png") });
});

for (const available of [true, false]) {
  test(`SQ-30 AC-03: king steps agree with coaching ${available ? "with" : "without"} a local voice`, async ({ page }) => {
    await recordSpeech(page, available);
    await createExplorer(page);
    await openBoard(page, /Royal Village/, "Two king steps");
    const companion = page.getByTestId("chess-companion");
    const cue = /one square in any direction.*does not test check/i;
    await expect(companion).toContainText(cue);
    await expect(companion).not.toContainText("never into check");
    await button(page, "Listen").press("Enter");
    if (available) {
      await expect(page.locator("html")).toHaveAttribute("data-spoken", cue);
      await expect(page.locator("html")).not.toHaveAttribute("data-spoken", /never into check/);
    } else {
      await expect(page.getByText(/No local English voice is available/)).toBeVisible();
    }
    await square(page, "a1").tap();
    await square(page, "b1").tap();
    await expect(square(page, "b1")).toHaveAccessibleName(/white king/);
    await square(page, "c2").tap();
    await expect(title(page, "Nicely explored!")).toBeVisible();
    expect((await page.evaluate(readProgress)).profiles[0].completed["fluency-king-two-steps"]).toBe("independent");
  });
}
