import { expect, test, type Page } from "@playwright/test";
import { openJournal, openPractice } from "../fixtures/navigation";
import { readProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
async function create(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Tactics scout");
  await page.getByTestId("create-profile").click();
  await expect(heading(page, "Your next stop")).toBeVisible();
  await openPractice(page, "Explore worlds");
}
async function complete(page: Page, title: string, from: string, to: string, retryTo?: string) {
  await page.locator(".mission-link").filter({ hasText: title }).click();
  await expect(heading(page, title)).toBeVisible();
  if (retryTo) {
    await square(page, from).tap();
    await square(page, retryTo).tap();
    await expect(page.getByText(/Restart to try a new path/)).toBeVisible();
    await button(page, "Restart board").click();
  }
  await square(page, from).tap();
  await square(page, to).tap();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Continue").click();
}

test("interaction and tactic worlds provide three original games per concept and safe king moves", async ({ page }) => {
  test.setTimeout(120_000);
  await create(page);
  const sections = [
    { world: "Treasure Traders", topic: "Attack", title: "Pressure on the file", from: "d1", to: "a1", retryTo: "d4" },
    { world: "Guardian Forest", topic: "Defend", title: "Protect the pawn", from: "e1", to: "d1", retryTo: "e2" },
    { world: "Guardian Forest", topic: "Trade", title: "An even rook exchange", from: "d1", to: "d4", retryTo: "d2" },
    { world: "Tactics Mountain", topic: "Gambit", title: "Open a bishop's line", from: "d2", to: "d4", retryTo: "d3" },
    { world: "Pattern Academy", topic: "Pin", title: "Pin the pawn", from: "a1", to: "a4" },
    { world: "Pattern Academy", topic: "Skewer", title: "King in front", from: "a1", to: "a4" },
    { world: "Tactics Mountain", topic: "Battery", title: "Two rooks on one line", from: "a1", to: "a4" },
    { world: "Tactics Mountain", topic: "Discovered attack", title: "Uncover the bishop", from: "b2", to: "c4" },
    { world: "King Rescue", topic: "Check", title: "Check along the rank", from: "a1", to: "a8" },
    { world: "Tactics Mountain", topic: "Checkmate", title: "No safe escape", from: "g6", to: "g7" },
    { world: "Tactics Mountain", topic: "Stalemate", title: "No check, no move", from: "g5", to: "g6" },
  ];
  for (const [index, section] of sections.entries()) {
    if (index === 0 || sections[index - 1].world !== section.world) {
      await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(section.world) }).click();
    }
    const topic = page.locator(".piece-topic").filter({ has: heading(page, section.topic) });
    await expect(topic.locator(".mission-link")).toHaveCount(3);
    await complete(page, section.title, section.from, section.to, "retryTo" in section ? section.retryTo : undefined);
  }
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /King Rescue/ }).click();
  const safety = page.locator(".piece-topic").filter({ has: heading(page, "Keep your king safe") });
  await expect(safety.locator(".mission-link")).toHaveCount(3);
  await safety.locator(".mission-link").filter({ hasText: "Give the king room" }).click();
  await square(page, "e1").tap();
  await square(page, "f1").tap();
  await expect(page.getByText(/doesn’t quite fit/)).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);
  await square(page, "d1").tap();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Continue").click();
  await openJournal(page);
  const { history } = (await page.evaluate(readProgress)).profiles[0];
  expect(history.filter(e => e.outcome === "practice").map(e => e.diagnostic)).toEqual([
    "unsolved", "unsolved", "unsolved", "unsolved", "illegal-move",
  ]);
  await expect(page.locator(".history-list").getByText("Skills: Check practice", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".history-list").getByText("Skills: Checkmate practice", { exact: true }).first()).toBeVisible();
});

test("parent-selected Vision targets stay hidden until placement; free-board exploration is unscored", async ({ page }) => {
  await create(page);
  await openPractice(page, "Vision practice");
  await page.getByLabel("Target coordinate").selectOption("a4");
  await button(page, "Hand over the board").click();
  await expect(heading(page, "Grown-up's coordinate")).toBeVisible();
  await expect(heading(page, "Find the called square")).toBeVisible();
  await expect(page.locator(".instruction")).not.toContainText("a4");
  await expect(page.getByText("a4", { exact: true })).toHaveCount(0);
  await button(page, "Black-facing").click();
  await square(page, "b4").tap();
  await expect(page.getByText(/That was b4/)).toBeVisible();
  await expect(button(page, "Back to Vision practice")).toBeVisible();
  await square(page, "a4").tap();
  await expect(heading(page, "Marker placed on a4!")).toBeVisible();
  await button(page, "Back to Vision practice").last().click();

  const freeBoard = page.locator(".free-board-panel");
  await freeBoard.locator("summary").click();
  await freeBoard.getByRole("group", { name: "Board orientation" }).getByRole("button", { name: "Black-facing" }).click();
  await freeBoard.getByRole("button", { name: /^e4,/ }).tap();
  await expect(freeBoard.getByText("Marker on e4.")).toBeVisible();
  await freeBoard.getByRole("button", { name: /^a4,/ }).tap();
  await expect(freeBoard.getByText("Marker on a4.")).toBeVisible();
  await freeBoard.getByRole("button", { name: "Clear marker" }).click();
  await openJournal(page);
  const entries = page.locator(".history-list li");
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText("Grown-up's coordinate");
  await expect(entries.locator(".history-stamp")).toHaveText(["Completed", "Practice"]);
  await expect(page.locator(".history-list")).not.toContainText("a4");
});
