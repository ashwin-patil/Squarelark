import { expect, test, type Page } from "@playwright/test";
import { readProgress } from "../fixtures/progress";
import { notationExamples, notationMove, notationQuestion, notationTopic, notationTopics, notationStages, type NotationExample } from "../../src/notation";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, coordinate: string) => page.getByTestId(`square-${coordinate}`);
const card = (page: Page, title: string) => page.locator(".mission-link").filter({ has: page.getByText(title, { exact: true }) });
async function create(page: Page, name = "Notation scout") {
  await page.goto("/");
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await button(page, "Read the Move").click();
}
async function play(page: Page, example: NotationExample, wrongRecord = false) {
  const move = notationMove(example);
  await square(page, move.from).tap();
  await square(page, move.to).tap();
  if (move.promotion) {
    const names = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };
    const name = Object.entries(names).find(([symbol]) => symbol === move.promotion)![1];
    await page.getByRole("group", { name: "Choose promotion" }).getByRole("button", { name, exact: true }).click();
  }
  const question = notationQuestion(example);
  if (question) {
    await expect(page.getByRole("heading", { name: question.prompt, exact: true })).toBeVisible();
    if (wrongRecord) {
      await button(page, question.choices.find(choice => choice !== question.answer)!).click();
      await expect(page.getByText(/Have another look at the record/)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Notation explored!", exact: true })).toHaveCount(0);
    }
    await button(page, question.answer).click();
  }
  await expect(page.getByRole("heading", { name: "Notation explored!", exact: true })).toBeVisible();
  await expect(page.locator(".notation-explanation")).toBeVisible();
}

for (const stage of notationStages) {
  test(`Read the Move completes every ${stage} example with board changes and finite stopping`, async ({ page }) => {
    test.setTimeout(120_000);
    await create(page);
    await page.getByLabel("Learning stage").selectOption(stage);
    for (const topic of notationTopics.filter(topic => topic.stage === stage)) {
      const tasks = notationExamples.filter(example => example.topic === topic.id);
      const section = page.locator(".piece-topic").filter({ has: page.getByRole("heading", { name: topic.name, exact: true }) });
      await expect(section.locator(".mission-link")).toHaveCount(tasks.length);
      await card(page, tasks[0].title).click();
      for (const [index, example] of tasks.entries()) {
        await expect(page.getByRole("heading", { name: example.title, exact: true })).toBeVisible();
        await expect(page.getByTestId("answer-arrow")).toHaveCount(example.guided ? 1 : 0);
        await play(page, example, stage === "records");
        const move = notationMove(example);
        const movedPiece = move.promotion === "n" ? "knight" : move.promotion === "b" ? "bishop" : move.promotion === "r" ? "rook" : move.promotion === "q" ? "queen" : undefined;
        if (movedPiece) await expect(square(page, move.to)).toHaveAccessibleName(new RegExp(movedPiece));
        if (move.isEnPassant()) await expect(square(page, move.to[0] + move.from[1])).not.toHaveAccessibleName(/pawn/);
        if (move.isKingsideCastle() || move.isQueensideCastle()) {
          await expect(square(page, `${move.isKingsideCastle() ? "f" : "d"}${move.from[1]}`)).toHaveAccessibleName(/rook/);
        }
        await button(page, index === tasks.length - 1 ? "Finish section" : "Next example").click();
      }
      await expect(page.getByLabel("Learning stage")).toHaveValue(stage);
    }
    await expect(page.getByText(/examples explored in this stage/)).toContainText(`${notationExamples.filter(example => notationTopic(example).stage === stage).length} of`);
    if (stage === "records") {
      const { history } = (await page.evaluate(readProgress)).profiles[0];
      expect(history.map(e => e.diagnostic)).toEqual(notationExamples.filter(example => notationTopic(example).stage === stage)
        .flatMap(() => ["progress", "wrong-answer", "solved"]));
    }
    if (stage !== "records") {
      await page.getByRole("button", { name: /^Try next stage:/ }).click();
      await expect(page.getByLabel("Learning stage")).toHaveValue(notationStages[notationStages.indexOf(stage) + 1]);
    }
  });
}

test("notation starts simple, preserves stage and help per explorer, and accepts keyboard input", async ({ page }) => {
  await create(page);
  await expect(page.getByLabel("Learning stage")).toHaveValue("basics");
  await expect(page.locator(".mission-link")).toHaveCount(notationExamples.filter(task => notationTopic(task).stage === "basics").length);
  await expect(card(page, "White castles kingside")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue: A pawn called e4", exact: true }).click();
  await expect(page.getByLabel("Notation to read")).toHaveText("e4");
  await play(page, notationExamples[0]);
  await button(page, "Done for now").click();
  await expect(page.getByRole("button", { name: "Continue: The d-file start", exact: true })).toBeVisible();
  await page.getByLabel("Learning stage").selectOption("complete");
  await card(page, "Choose the rank").click();
  await square(page, "a1").tap();
  await square(page, "b2").tap();
  await expect(page.getByText(/not legal here/)).toBeVisible();
  await square(page, "a3").tap();
  await square(page, "a2").tap();
  await expect(page.getByText(/That legal move is R3a2, not R1a2/)).toBeVisible();
  await button(page, "Get a hint").click();
  await button(page, "Show me").click();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await button(page, "Restart board").click();
  await page.reload();
  await button(page, "Read the Move").click();
  await expect(page.getByLabel("Learning stage")).toHaveValue("complete");
  await card(page, "Choose the rank").click();
  await expect(page.getByTestId("answer-arrow")).toHaveCount(1);
  await square(page, "a1").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history.map(e => [e.diagnostic, e.assistance])).toEqual([
    ["solved", "demonstrated"], ["illegal-move", "independent"], ["wrong-answer", "independent"], ["solved", "demonstrated"],
  ]);
  await button(page, "Done for now").click();
  await button(page, "Practice journal").click();
  await expect(page.locator(".history-list").getByText(/With a demonstration/).first()).toBeVisible();
  await button(page, "Switch profile: Notation scout").click();
  await page.getByRole("textbox").fill("Other reader");
  await page.getByTestId("create-profile").click();
  await button(page, "Read the Move").click();
  await expect(page.getByLabel("Learning stage")).toHaveValue("basics");
  await expect(page.getByText("0 of 8 examples explored in this stage.")).toBeVisible();
  await button(page, "Switch profile: Other reader").click();
  await button(page, "Notation scout").click();
  await button(page, "Read the Move").click();
  await expect(page.getByLabel("Learning stage")).toHaveValue("complete");
});

test("promotion alternatives do not satisfy a different notation prompt", async ({ page }) => {
  await create(page);
  await page.getByLabel("Learning stage").selectOption("complete");
  await card(page, "Promote to a knight").click();
  await square(page, "a7").tap(); await square(page, "a8").tap();
  await button(page, "Queen").click();
  await expect(page.getByText(/That legal move is a8=Q\+, not a8=N/)).toBeVisible();
  await expect(square(page, "a7")).toHaveAccessibleName(/white pawn/);
  const task = notationExamples.find(example => example.id === "notation-promotion-04")!;
  await play(page, task);
  await expect(square(page, "a8")).toHaveAccessibleName(/white knight/);
});

for (const [width, height] of [[768, 1024], [1024, 768], [820, 1180], [1180, 820]]) {
  test(`notation board and essential controls fit ${width}x${height}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await create(page, "Tablet reader");
    await page.getByLabel("Learning stage").selectOption("complete");
    await card(page, "Black's en passant").click();
    const board = page.getByRole("group", { name: "Chessboard", exact: true });
    await expect(board).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    const history = page.locator("details").filter({ has: page.getByText("Moves already played", { exact: true }) });
    await expect(history).toHaveAttribute("open", "");
    await expect(history).toContainText("Last move:");
    expect((await button(page, "Restart board").boundingBox())!.y).toBeLessThan((await history.boundingBox())!.y);
    for (const locator of [board, button(page, "Get a hint"), button(page, "Restart board"), button(page, "Back to Read the Move"), button(page, "Listen")]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height, await locator.textContent() ?? "Board/control").toBeLessThanOrEqual(height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect((await square(page, "d4").boundingBox())!.width).toBeGreaterThanOrEqual(44);
    const path = testInfo.outputPath(`notation-${width}x${height}.png`);
    await page.screenshot({ path, animations: "disabled" });
    await testInfo.attach("notation", { path, contentType: "image/png" });
    await play(page, notationExamples.find(example => example.id === "notation-en-passant-02")!);
  });
}
