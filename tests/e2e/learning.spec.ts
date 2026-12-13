import { expect, test, type Page } from "@playwright/test";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const heading = (p: Page, name: string) => p.getByRole("heading", { name, exact: true });
const square = (p: Page, name: string) => p.getByTestId(`square-${name}`);
async function newExplorer(p: Page, name: string) {
  await p.goto("/");
  await p.getByRole("textbox").fill(name);
  await p.getByTestId("create-profile").click();
  await expect(heading(p, "The Knight Trail")).toBeVisible();
}
async function grownups(p: Page) {
  await button(p, "Grown-ups").click();
  await p.getByLabel("What is 3 plus 4?").fill("7");
  await button(p, "Open grown-up settings").click();
}
async function world(p: Page, name: string) {
  await button(p, "Explore worlds").click();
  await p.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(name) }).click();
}
async function solvePiece(p: Page) {
  const title = await p.locator("main h1").innerText();
  const piece = /^Meet the (knight|rook|bishop|pawn|queen|king)$/.exec(title)?.[1];
  if (!piece) throw new Error(`Expected a piece foundation, got ${title}`);
  await button(p, `Black ${piece}`).click();
  await expect(heading(p, "Nicely explored!")).toBeVisible();
}

test("daily outing resumes, finishes, and links mastery to independent journal entries", async ({ page }, testInfo) => {
  await newExplorer(page, "Robin");
  await grownups(page);
  await page.getByLabel("Daily adventure length").selectOption("5");
  await button(page, "Daily adventure").click();
  await expect(page.getByText(/^0 of 5 stops explored/)).toBeVisible();
  await button(page, "Start daily adventure").click();
  await solvePiece(page);
  await button(page, "Back to daily adventure").click();
  await expect(page.getByText(/^1 of 5 stops explored/)).toBeVisible();
  const next = await page.locator("section.paper h2").innerText();
  await page.reload();
  await button(page, "Daily adventure").click();
  await button(page, "Resume daily adventure").click();
  await expect(heading(page, next)).toBeVisible();
  for (let stop = 1; stop < 5; stop++) { await solvePiece(page); await button(page, "Continue").click(); }
  await expect(heading(page, "Adventure complete!")).toBeVisible();
  await button(page, "Treasure room").click();
  await expect(page.getByText("Still exploring", { exact: true })).toHaveCount(10);
  await button(page, "Daily adventure").click();
  await expect(heading(page, "Adventure complete!")).toBeVisible();
  await button(page, "Explore for fun").click();
  await page.getByRole("button", { name: /^Meet the knight / }).click();
  await solvePiece(page);
  await button(page, "Back to worlds").click();
  await button(page, "Treasure room").click();
  await button(page, "See evidence for Piece spotter").click();
  await expect(heading(page, "Piece spotter evidence")).toBeVisible();
  await expect(page.getByText("Independent · Session 1", { exact: true })).toHaveCount(5);
  await expect(page.getByText("Independent · Session 2", { exact: true })).toBeVisible();
  await expect(page.locator("time")).toHaveCount(6);
  await button(page, "Show all history").click();
  await expect(page.getByText("1 practice day", { exact: true })).toBeVisible();
  await expect(page.getByText("1 practice week", { exact: true })).toBeVisible();
  await button(page, "Previous month").click();
  await expect(page.getByRole("button", { name: /, practice day$/ })).toHaveCount(0);
  await button(page, "Next month").click();
  await page.getByRole("button", { name: /, practice day$/ }).click();
  await expect(page.getByRole("heading", { name: /^Entries for / })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("practice-calendar.png"), fullPage: true });
});

test("world missions use selection, blockers, forks and pawn turns without revealing answers", async ({ page }, testInfo) => {
  await newExplorer(page, "Finch");
  await world(page, "Castle Trails");
  await page.getByRole("button", { name: /^Around the garden wall / }).click();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "150%"; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(square(page, "a1")).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.setViewportSize(viewport);
  await expect(square(page, "d1")).toHaveAccessibleName(/highlighted goal/);
  await square(page, "a1").click(); await square(page, "a4").click();
  await expect(page.getByText("Moves: 0 of 3 · 2 goals left", { exact: true })).toBeVisible();
  await square(page, "d1").focus(); await page.keyboard.press("Enter");
  await expect(page.getByText("Moves: 1 of 3 · 1 goal left", { exact: true })).toBeVisible();
  await expect(square(page, "d1")).toBeFocused();
  await square(page, "d1").click(); await square(page, "d4").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await world(page, "Detective Kingdom");
  await page.getByRole("button", { name: /^Watch the tower / }).click();
  await expect(square(page, "d3")).not.toHaveAccessibleName(/goal/);
  await square(page, "e4").click(); await button(page, "Check selection").click();
  await expect(button(page, "Continue")).toHaveCount(0);
  await button(page, "Get a hint").click(); await button(page, "Show me").click();
  await expect(square(page, "d3")).toHaveAccessibleName(/goal/);
  await button(page, "Restart board").click();
  await square(page, "d3").click(); await button(page, "Check selection").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await page.getByRole("button", { name: /^Two towers at once / }).click();
  await expect(square(page, "c2")).not.toHaveAccessibleName(/goal/);
  await square(page, "a1").click(); await square(page, "c2").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await page.getByRole("button", { name: /^First to the far bank / }).click();
  await square(page, "a6").click(); await square(page, "a7").click();
  await expect(square(page, "h4")).toHaveAccessibleName(/black pawn/);
  await square(page, "a7").click(); await square(page, "a8").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await page.screenshot({ path: testInfo.outputPath("world-atlas.png"), fullPage: true });
  await button(page, "Practice journal").click();
  const entry = page.locator(".history-list li").filter({ hasText: "Watch the tower" }).filter({ hasText: "Completed" });
  await expect(entry).toContainText("With a demonstration");
});

test("grown-up changes protect unrelated explorers and require confirmation before backup replacement", async ({ page }, testInfo) => {
  await newExplorer(page, "Acorn");
  await page.getByTestId("continue-adventure").click();
  await button(page, "Knight").click();
  await button(page, "Back to Today").click();
  await button(page, "Switch profile: Acorn").click();
  await page.getByRole("textbox").fill("Wren"); await page.getByTestId("create-profile").click();
  await grownups(page);
  await page.getByLabel("Nickname", { exact: true }).fill("Fern");
  await page.getByRole("radio", { name: "Frog" }).check();
  await button(page, "Save explorer details").click();
  await expect(button(page, "Switch profile: Fern")).toBeVisible();
  await page.getByRole("checkbox", { name: "Rook Treasure Hunt" }).check();
  await button(page, "Save familiar topics").click();
  await button(page, "Pause play").click();
  await button(page, "Today").click(); await expect(page.getByTestId("continue-adventure")).toBeDisabled();
  await button(page, "Treasure room").click();
  await expect(page.getByText("Still exploring", { exact: true })).toHaveCount(10);
  await grownups(page);
  await button(page, "Resume play").click();
  const downloading = page.waitForEvent("download");
  await button(page, "Download backup").click();
  const backupPath = testInfo.outputPath("explorer-backup.json");
  await (await downloading).saveAs(backupPath);
  await page.getByLabel("Select backup to restore").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByText(/not a valid Squarelark backup/)).toBeVisible();
  await button(page, "Delete explorer").click(); await button(page, "Cancel").click();
  await expect(button(page, "Switch profile: Fern")).toBeVisible();
  await button(page, "Delete explorer").click(); await button(page, "Confirm delete").click();
  await expect(button(page, "Fern")).toHaveCount(0);
  await button(page, "Acorn").click();
  await expect(heading(page, "Find a square")).toBeVisible();
  await grownups(page);
  await button(page, "Reset learning progress").click(); await button(page, "Confirm reset").click();
  await expect(page.getByText("Acorn’s learning progress was reset. Other explorers were not changed.", { exact: true })).toBeVisible();
  await page.getByLabel("Select backup to restore").setInputFiles(backupPath);
  await expect(heading(page, "Replace all explorers?")).toBeVisible();
  await expect(button(page, "Switch profile: Acorn")).toBeVisible();
  await button(page, "Confirm replace all").click();
  await button(page, "Fern").click(); await button(page, "Switch profile: Fern").click();
  await button(page, "Acorn").click(); await expect(heading(page, "Find a square")).toBeVisible();
});

test("help alone does not count as practice and survives leaving and refreshing an unfinished mission", async ({ page }) => {
  await newExplorer(page, "Pip");
  await page.getByTestId("continue-adventure").click();
  await button(page, "Get a hint").click();
  await expect(button(page, "Show me")).toBeVisible();
  await page.reload();
  await button(page, "Practice journal").click();
  await expect(page.getByText("0 practice days", { exact: true })).toBeVisible();
  await button(page, "Today").click(); await page.getByTestId("continue-adventure").click();
  await expect(button(page, "Show me")).toBeVisible();
  await button(page, "Knight").click();
  await button(page, "Back to Today").click(); await button(page, "Practice journal").click();
  await expect(page.locator(".history-list li").filter({ hasText: "Completed" })).toContainText("With a hint");
});

test("a stale mission remains retryable without overwriting another tab's changes", async ({ page, context }) => {
  await newExplorer(page, "Jay");
  await page.getByTestId("continue-adventure").click();
  const other = await context.newPage(); await other.goto("/");
  await grownups(other);
  await other.getByLabel("Nickname", { exact: true }).fill("Blue jay");
  await button(other, "Save explorer details").click(); await expect(button(other, "Switch profile: Blue jay")).toBeVisible();
  await button(page, "Knight").click();
  await expect(page.getByText(/Change not saved\. Another tab/)).toBeVisible();
  await expect(button(page, "Continue")).toHaveCount(0);
  await button(page, "Read latest saved progress").click();
  await button(page, "Retry saving this action").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await expect(button(page, "Switch profile: Blue jay")).toBeVisible();
  await button(page, "Back to Today").click(); await button(page, "Practice journal").click();
  await expect(page.locator(".history-list li").filter({ hasText: "Completed" })).toHaveCount(1);
});

test("unavailable storage is explicit and temporary play never claims to be saved", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
  });
  await newExplorer(page, "Temporary explorer");
  await expect(page.getByText("Temporary play — not saved.", { exact: true })).toBeVisible();
  await page.getByTestId("continue-adventure").click();
  await button(page, "Knight").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await expect(button(page, "Temporary explorer")).toHaveCount(0);
});
