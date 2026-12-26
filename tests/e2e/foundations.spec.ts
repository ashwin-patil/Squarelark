import { expect, test, type Locator, type Page } from "@playwright/test";
import { catalog, worldFor } from "../../src/engine";
import { classicStart, seedProgress } from "../fixtures/progress";
import { openJournal, openPractice } from "../fixtures/navigation";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const recommended = (page: Page) => page.getByTestId("continue-adventure");
const expectedWorlds = [
  "Chess Playground", "Straight & Diagonal Kingdom", "Jumping Island", "Royal Village", "Vision Valley",
  "Treasure Traders", "Guardian Forest", "King Rescue", "Pattern Academy", "Tactics Mountain", "Thinking Island", "Endgame Valley", "Opening Academy", "Strategy Kingdom",
  "Puzzle Masters",
];
async function createExplorer(page: Page, name: string) {
  await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").click();
  await expect(heading(page, "Your next stop")).toBeVisible();
}

test("SQ-23: Journey keeps 40 stops and shows both new atlas landmarks", async ({ page }) => {
  await page.goto("/");
  await createExplorer(page, "Map scout");
  await button(page, "Journey map").tap();
  await expect(heading(page, "Your learning journey")).toBeVisible();
  await button(page, "All stops").tap();
  const stops = page.getByRole("list", { name: "Recommended journey stops" }).getByRole("button");
  await expect(stops).toHaveCount(40);
  await expect(stops.first()).toHaveAccessibleName("Meet the pawn, Current stop, recommended next");
  await page.getByText("World landmarks", { exact: true }).tap();
  await expect(page.getByText("Thinking Island", { exact: true })).toBeVisible();
  await expect(page.getByText("Strategy Kingdom", { exact: true })).toBeVisible();
});

test("all playable worlds expose their full activities without empty future destinations", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await createExplorer(page, "Board scout");
  await expect(heading(page, "Meet the pawn")).toBeVisible();
  await openPractice(page, "Explore worlds");
  const worlds = page.getByRole("group", { name: "Worlds" }).getByRole("button");
  await expect(worlds).toHaveCount(expectedWorlds.length);
  for (const [index, world] of expectedWorlds.entries()) await expect(worlds.nth(index)).toHaveAccessibleName(new RegExp(world));
  const challenges: Record<string, [string, string[]][]> = {
    "Treasure Traders": [["Attack games", ["Attack"]]],
    "Guardian Forest": [["Defend · Trade", ["Defend", "Trade"]]],
    "King Rescue": [["Tactics and king safety", ["Check", "Keep your king safe"]]],
    "Pattern Academy": [["Tactics", ["Pin", "Skewer"]]],
    "Tactics Mountain": [["Gambit games", ["Gambit"]], ["Tactics", ["Battery", "Discovered attack", "Checkmate", "Stalemate"]]],
    "Opening Academy": [["Opening activities", ["Set up the army", "Try a plan", "Copy a short example", "Look again"]]],
  };
  for (const world of expectedWorlds) {
    await worlds.filter({ hasText: world }).click();
    const activities = page.getByRole("region", { name: `Activities in ${world}` });
    const missions = activities.locator(".mission-link");
    const cards = catalog.filter(m => m.kind !== "notation" && worldFor(m) === world);
    if (world === "Endgame Valley" || world === "Opening Academy") expect(cards).toHaveLength(18);
    if (world === "Thinking Island") expect(cards).toHaveLength(6);
    if (world === "Strategy Kingdom") expect(cards).toHaveLength(12);
    if (world === "Puzzle Masters") {
      expect(cards).toHaveLength(30);
      for (const [label, count] of [["Warm-ups", 20], ["Stretch puzzles", 10]] as const) {
        await button(page, label).click();
        await expect(missions).toHaveCount(count);
        const group = cards.filter(m => m.kind === "masters" && !!m.stretch === (label === "Stretch puzzles"));
        expect((await missions.locator("strong").allTextContents()).sort()).toEqual(group.map(m => m.title).sort());
        await expect(activities.locator(".mission-link:disabled")).toHaveCount(0);
      }
      continue;
    }
    await expect(missions).toHaveCount(cards.length);
    for (const [name, topics] of challenges[world] ?? []) {
      const group = activities.locator(".atlas-section").filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });
      await expect(group.getByRole("heading", { level: 4 })).toHaveText(topics);
    }
    if (world === "Vision Valley") {
      await expect(activities.getByRole("button", { name: "Open Vision practice", exact: true })).toBeEnabled();
      await expect(activities.getByRole("button", { name: "Open Read the Move", exact: true })).toBeEnabled();
      continue;
    }
    await expect(missions.first()).toBeEnabled();
    expect((await missions.locator("strong").allTextContents()).sort()).toEqual(cards.map(m => m.title).sort());
    await expect(activities.locator(".mission-link:disabled")).toHaveCount(0);
    if (world === "Chess Playground") {
      for (const topic of ["Files", "Ranks", "Light and dark", "Coordinates"]) {
        await expect(activities.locator(".board-topic").filter({ has: heading(page, topic) }).getByRole("button")).toHaveCount(4);
      }
    }
    for (const card of cards) {
      if (card.kind !== "piece") continue;
      const piece = card.answer[0].toUpperCase() + card.answer.slice(1);
      await expect(activities.locator(".piece-topic").filter({ has: heading(page, piece) }).locator(".mission-link")).toHaveCount(5);
    }
    if (world === "Jumping Island" || world === "Straight & Diagonal Kingdom") {
      for (const [section, kind] of [["Hungry Knight", "knight"], ["Rook Treasure Hunt", "rook"], ["Bishop Maze", "bishop"]]) {
        const links = activities.locator(".atlas-section").filter({ has: heading(page, section) }).getByRole("button");
        await expect(links).toHaveCount(cards.filter(m => m.kind === kind).length);
      }
    }
  }
});

test("the classic foundation route teaches with cues, then connects to a replayable round and later review", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await page.evaluate(seedProgress, classicStart);
  await page.reload();
  await expect(heading(page, "Follow the lanterns")).toBeVisible();
  const stops = [
    { title: "Follow the lanterns", squares: ["c2", "c3", "c4"], guided: true },
    { title: "A column by the hedge", squares: ["f5", "f6", "f7"], guided: false },
    { title: "The lantern row", squares: ["c6", "d6", "e6"], guided: true },
    { title: "Across the stepping stones", squares: ["e2", "f2", "g2"], guided: false },
    { title: "The checkerboard path", squares: ["c3", "b4"], guided: true },
    { title: "The dark square patch", squares: ["a1", "b2"], guided: false },
    { title: "Find a square", squares: ["d4"], guided: true },
    { title: "A letter and a number", squares: ["b4"], guided: false },
  ];
  for (const [i, stop] of stops.entries()) {
    if (i === 1) await page.reload();
    const journey = i % 2 === 0;
    await button(page, journey ? "Adventure" : "Practice").click();
    await (journey ? page.getByTestId("continue-journey") : recommended(page)).click();
    await expect(heading(page, stop.title)).toBeVisible();
    const first = square(page, stop.squares[0]);
    if (stop.guided) await expect(first).toHaveAccessibleName(/highlighted goal/);
    else await expect(first).not.toHaveAccessibleName(/highlighted goal/);
    if (i === 1) {
      await square(page, "e5").tap();
      await button(page, "Check selection").click();
      await expect(page.getByText(/Have another look/)).toBeVisible();
      await square(page, "e5").tap();
    }
    for (const s of stop.squares) await square(page, s).tap();
    if (i !== 6) await button(page, "Check selection").click();
    await expect(heading(page, "Nicely explored!")).toBeVisible();
    await button(page, journey ? "Done for now" : "Continue").click();
  }
  await button(page, "Adventure").click();
  await expect(page.getByTestId("continue-journey")).toHaveText("Continue");
  await expect(recommended(page)).toHaveCount(0);
  await openPractice(page, "Vision practice");
  await button(page, "Start round").click();
  for (const s of ["a4", "b4", "h8", "f2"]) {
    await square(page, s).tap();
    await button(page, s === "f2" ? "Finish round" : "Next marker").click();
  }
  await button(page, "Done for now").click();
  await button(page, "Practice").click();
  await expect(heading(page, "Meet the pawn")).toBeVisible();
  await recommended(page).click();
  await button(page, "Pawn").tap();
  await button(page, "Continue").click();
  await page.reload();
  await button(page, "Practice").click();
  await expect(recommended(page)).toHaveText("Revisit the board");
  await expect(heading(page, "Follow a file")).toBeVisible();
  await openJournal(page);
  await expect(page.locator(".history-list li")).toHaveCount(14);
  const complete = page.locator(".history-list li").filter({ hasText: "Completed" });
  await expect(complete).toHaveCount(13);
  await expect(complete.filter({ hasText: "Follow the lanterns" })).toContainText("With a demonstration");
  await expect(complete.filter({ hasText: "A column by the hedge" })).toContainText("Independent");
});

test("vision keeps canonical placements, assistance, orientation and round progress per explorer", async ({ page }) => {
  await page.addInitScript(() => {
    if ("speechSynthesis" in window) Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => [] });
  });
  await page.goto("/");
  await createExplorer(page, "Marker scout");
  await openPractice(page, "Vision practice");
  await button(page, "Start round").tap();
  await expect(page.locator(".vision-activity #page-title")).toBeFocused();
  const board = (view: string) => page.getByRole("group", { name: `Chessboard, ${view}-facing` }).getByRole("button");
  await expect(board("White").first()).toHaveAttribute("data-testid", "square-a8");
  await expect(board("White").last()).toHaveAttribute("data-testid", "square-h1");
  await expect(square(page, "a4")).not.toHaveAccessibleName(/highlighted|marker placed/);
  await button(page, "Listen").tap();
  await expect(page.getByText(/No local English voice is available|Audio isn’t available/)).toBeVisible();
  await square(page, "b4").tap();
  await expect(page.getByText(/That was b4/)).toBeVisible();
  await expect(square(page, "b4").locator('[data-answer="wrong"]')).toBeVisible();
  await expect(button(page, "Next marker")).toHaveCount(0);
  await button(page, "Get a hint").tap();
  await expect(square(page, "a1")).toHaveAccessibleName(/highlighted file label/);
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await expect(square(page, "a4")).not.toHaveAccessibleName(/highlighted goal/);
  await button(page, "Black-facing").tap();
  await expect(heading(page, "Find a4")).toBeVisible();
  await expect(board("Black").first()).toHaveAttribute("data-testid", "square-h1");
  await expect(board("Black").last()).toHaveAttribute("data-testid", "square-a8");
  await square(page, "b4").focus();
  await page.keyboard.press("ArrowRight");
  await expect(square(page, "a4")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(square(page, "a4")).toHaveAccessibleName(/marker placed/);
  await button(page, "Leave round").tap();
  await expect(page.getByText("1 of 4 markers placed.")).toBeVisible();
  await page.reload();
  await openPractice(page, "Vision practice", "tap");
  await expect(button(page, "Black-facing")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Resume round").tap();
  await expect(heading(page, "Find b4")).toBeVisible();
  await button(page, "White-facing").tap();
  for (const s of ["b4", "h8", "f2"]) {
    if (s === "h8") {
      await button(page, "Get a hint").tap();
      await button(page, "Show me").tap();
      await expect(square(page, s)).toHaveAccessibleName(/highlighted goal/);
    }
    await square(page, s).tap();
    await button(page, s === "f2" ? "Finish round" : "Next marker").tap();
  }
  await expect(heading(page, "Round complete!")).toBeVisible();
  await button(page, "Play another round").tap();
  await expect(heading(page, "Find h1")).toBeVisible();
  await square(page, "a4").tap();
  await expect(square(page, "a4").locator('[data-answer="wrong"]')).toBeVisible();
  await button(page, "Leave round").tap();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await expect(button(page, "Done for now")).toHaveCount(0);
  await button(page, "Back to Adventure").tap();
  await openJournal(page, "tap");
  const journal = page.locator(".history-list li").filter({ hasText: "Completed" });
  await expect(journal).toHaveCount(4);
  await expect(journal.filter({ hasText: "a4" })).toContainText("With a hint");
  await expect(journal.filter({ hasText: "a4" })).toContainText("Black-facing");
  await expect(journal.filter({ hasText: "b4" })).toContainText("Independent");
  await expect(journal.filter({ hasText: "h8" })).toContainText("With a demonstration");
  await button(page, "Switch profile: Marker scout").tap();
  await createExplorer(page, "Second scout");
  await openPractice(page, "Vision practice", "tap");
  await expect(button(page, "Start round")).toBeVisible();
  await expect(button(page, "White-facing")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Switch profile: Second scout").tap();
  await button(page, "Marker scout").tap();
  await openPractice(page, "Vision practice", "tap");
  await button(page, "Resume round").tap();
  await expect(heading(page, "Find h1")).toBeVisible();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
});

for (const side of ["White", "Black"]) {
  test(`Vision labels can be hidden without changing ${side}-facing targets, controls or explorer progress`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    await createExplorer(page, "Label scout");
    await openPractice(page, "Vision practice");
    const toggle = () => page.getByRole("button", { name: /^File and rank labels:/ }).first();
    await expect(toggle()).toHaveAttribute("aria-pressed", "true");
    await button(page, `${side}-facing`).click();
    await toggle().click();
    await button(page, "Start round").click();
    const labels = page.locator(".board .file, .board .rank");
    await expect(labels).toHaveCount(0);
    await expect(heading(page, "Find a4")).toBeVisible();
    await expect(page.locator(".instruction")).toContainText("a4");
    await expect(square(page, "a4")).toHaveAccessibleName("a4, light square");
    await square(page, "b4").tap();
    await expect(page.getByText(/That was b4/)).toBeVisible();
    await toggle().click();
    await expect(labels).toHaveCount(16);
    await expect(page.getByText(/That was b4/)).toBeVisible();
    await toggle().click();
    await expect(labels).toHaveCount(0);
    await expect(toggle()).toBeEnabled();
    await square(page, "b4").focus();
    await page.keyboard.press(side === "White" ? "ArrowLeft" : "ArrowRight");
    await expect(square(page, "a4")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(heading(page, "Marker placed on a4!")).toBeVisible();
    await button(page, "Next marker").click();
    await expect(heading(page, "Find b4")).toBeVisible();
    await button(page, "Leave round").click();
    await page.reload();
    await openPractice(page, "Vision practice");
    await expect(toggle()).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("1 of 4 markers placed.")).toBeVisible();
    await expect(button(page, `${side}-facing`)).toHaveAttribute("aria-pressed", "true");

    await page.getByLabel("Target coordinate").selectOption("b4");
    await button(page, "Hand over the board").click();
    await expect(labels).toHaveCount(0);
    await expect(heading(page, "Find the called square")).toBeVisible();
    await toggle().click();
    await expect(labels).toHaveCount(16);
    await toggle().click();
    await square(page, "b4").tap();
    await expect(heading(page, "Marker placed on b4!")).toBeVisible();
    await button(page, "Back to Vision practice").last().click();
    await expect(page.getByText("1 of 4 markers placed.")).toBeVisible();

    const free = page.locator(".free-board-panel");
    await free.locator("summary").click();
    await free.getByRole("button", { name: `${side}-facing`, exact: true }).click();
    await expect(free.locator(".rank, .file")).toHaveCount(0);
    await free.getByRole("button", { name: /^a4,/ }).tap();
    await expect(free.locator("[data-answer]")).toHaveCount(0);
    await free.getByRole("button", { name: /^File and rank labels:/ }).click();
    await expect(free.locator(".rank, .file")).toHaveCount(16);
    await expect(free.getByText("Marker on a4.")).toBeVisible();
    await expect(free.getByRole("button", { name: `${side}-facing`, exact: true })).toHaveAttribute("aria-pressed", "true");
    await free.getByRole("button", { name: /^File and rank labels:/ }).click();

    await button(page, "Switch profile: Label scout").click();
    await createExplorer(page, "Other labels");
    await openPractice(page, "Vision practice");
    await expect(toggle()).toHaveAttribute("aria-pressed", "true");
    await button(page, "Switch profile: Other labels").click();
    await button(page, "Label scout").click();
    await openPractice(page, "Vision practice");
    await expect(toggle()).toHaveAttribute("aria-pressed", "false");
  });
}

for (const [width, height] of [[768, 1024], [1024, 768], [820, 1180], [1180, 820]]) {
  test(`foundation and vision touch controls fit ${width}x${height}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByTestId("create-profile")).toBeVisible();
    await page.evaluate(seedProgress, classicStart);
    await page.reload();
  await openPractice(page, "Explore worlds", "tap");
  const worldCards = page.getByRole("group", { name: "Worlds" }).getByRole("button");
  await expect(worldCards).toHaveCount(expectedWorlds.length);
  for (const card of await worldCards.all()) {
    const bounds = await card.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await button(page, "Adventure").tap();
    const initialViewport = async (name: string, controls: Locator[]) => {
      const board = page.getByRole("group", { name: /^Chessboard/ });
      await expect(board).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const element of [board, ...controls]) {
        const bounds = await element.boundingBox();
        const label = await element.getAttribute("aria-label") ?? await element.textContent();
        expect(bounds, `${name}: ${label}`).not.toBeNull();
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.y).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
        expect(bounds!.y + bounds!.height, `${name}: ${label}`).toBeLessThanOrEqual(height);
      }
      expect((await square(page, "c4").boundingBox())!.width).toBeGreaterThanOrEqual(44);
      const path = testInfo.outputPath(`${name}-${width}x${height}.png`);
      await page.screenshot({ path, animations: "disabled" });
      await testInfo.attach(name, { path, contentType: "image/png" });
    };
    await page.getByTestId("continue-journey").tap();
    await initialViewport("foundation", [button(page, "Check selection"), button(page, "Get a hint"), button(page, "Listen")]);
    for (const s of ["c2", "c3", "c4"]) await square(page, s).tap();
    await button(page, "Check selection").tap();
    await button(page, "Done for now").tap();
    await openPractice(page, "Vision practice", "tap");
    await button(page, "Black-facing").tap();
    await button(page, "Start round").tap();
    await initialViewport("vision", [button(page, "Leave round"), button(page, "Black-facing"), button(page, "File and rank labels: on"), button(page, "Get a hint"), button(page, "Listen")]);
    await square(page, "a4").tap();
    await expect(heading(page, "Marker placed on a4!")).toBeVisible();
  });
}
