import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { catalog, initialPosition, actions, solution, targetSquares, worldFor, type Mission } from "../../src/engine";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

async function snapshot(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
}
async function startExplorer(page: Page, name?: string) {
  await page.goto("/");
  if (name) await page.getByRole("textbox").fill(name);
  await page.getByTestId("create-profile").tap();
  await expect(heading(page, "The Knight Trail")).toBeVisible();
}
async function grownups(page: Page) {
  await button(page, "Grown-ups").tap();
  await page.getByLabel("What is 3 plus 4?").fill("7");
  await button(page, "Open grown-up settings").tap();
}
async function openMission(page: Page, mission: Mission) {
  await button(page, "Explore worlds").tap();
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(worldFor(mission.kind)) }).tap();
  await page.getByRole("button").filter({ has: page.locator("strong", { hasText: new RegExp(`^${mission.title}$`) }) }).tap();
  await expect(heading(page, mission.title)).toBeVisible();
}
async function complete(page: Page, mission: Mission) {
  if (mission.kind === "piece") {
    await button(page, `Black ${mission.answer}`).tap();
  } else if (mission.kind === "coordinate" || mission.kind === "danger") {
    for (const target of targetSquares(mission)) await square(page, target).tap();
    if (mission.kind === "danger" || !mission.guided) await button(page, "Check selection").tap();
  } else {
    const path = solution(mission);
    if (!path) throw new Error(`No solution for ${mission.id}`);
    for (const action of path) {
      if ("pass" in action) await button(page, "Pass turn").tap();
      else { await square(page, action.from).tap(); await square(page, action.to).tap(); }
    }
  }
  await expect(button(page, "Continue")).toBeVisible();
}
async function completeCurrent(page: Page) {
  const title = await page.locator("main h1").innerText();
  const mission = catalog.find(m => m.title === title);
  if (!mission) throw new Error(`Unknown mission title: ${title}`);
  await complete(page, mission);
}
async function readState(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("squarelark", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<import("../../src/learning").LearningState>((resolve, reject) => {
        const request = db.transaction("progress").objectStore("progress").get("local");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  });
}

test("EVAL-02: S01-S12 tablet walkthrough (synthetic adult-operated learner)", async ({ page }, info) => {
  const scenarios: string[] = [];
  const started = Date.now();
  const observations: Record<string, unknown> = {
    revision, project: info.project.name, viewport: page.viewportSize(),
    browserVersion: page.context().browser()?.version(),
  };
  await page.clock.setFixedTime(new Date("2026-12-01T12:00:00Z"));
  await test.step("S01 fresh visitor and optional nickname", async () => {
    await page.goto("/");
    await expect(page.getByTestId("create-profile")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("entry-viewport.png") });
    observations.entry = await page.getByTestId("create-profile").boundingBox();
    await snapshot(page, info, "entry");
    await page.getByTestId("create-profile").tap();
    await expect(heading(page, "The Knight Trail")).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("button")).toHaveCount(6);
    await snapshot(page, info, "today");
    scenarios.push("S01");
  });
  await test.step("S02 zero-knowledge path: identity, coordinate, knight capture", async () => {
    await page.getByTestId("continue-adventure").tap();
    await snapshot(page, info, "piece");
    await button(page, "Knight").tap();
    observations.scriptedFirstSuccessMs = Date.now() - started;
    await button(page, "Continue").tap();
    await expect(square(page, "d4")).toHaveAccessibleName(/highlighted goal/);
    await snapshot(page, info, "coordinate");
    await square(page, "d4").tap();
    await button(page, "Continue").tap();
    observations.boardCell = await square(page, "d4").boundingBox();
    await page.evaluate(() => window.scrollTo(0, 0));
    observations.hintAtInitialScroll = await button(page, "Get a hint").boundingBox();
    await snapshot(page, info, "knight-before-help");
    scenarios.push("S02");
  });
  await test.step("S05 repeated illegal moves do not trigger automatic help", async () => {
    await square(page, "d4").tap();
    for (let i = 0; i < 3; i++) await square(page, "f4").tap();
    await expect(page.getByText("That move doesn’t quite fit. Try another square or ask for a hint.")).toBeVisible();
    await expect(square(page, "e6")).not.toHaveAccessibleName(/highlighted goal/);
    observations.historyAfterIllegalMoves = (await readState(page)).profiles[0].history.length;
    await snapshot(page, info, "repeated-mistakes");
    scenarios.push("S05");
  });
  await test.step("S06 requested hint and static demonstration", async () => {
    await button(page, "Get a hint").tap();
    await button(page, "Show me").tap();
    await expect(square(page, "e6")).toHaveAccessibleName(/highlighted goal/);
    await snapshot(page, info, "demonstration");
    await square(page, "e6").tap();
    await expect(heading(page, "Your first knight trophy!")).toBeVisible();
    scenarios.push("S06");
  });
  await test.step("S09 first trophy, then mastery earned through actual UI actions", async () => {
    await snapshot(page, info, "first-trophy");
    await button(page, "Back to Today").tap();
    await button(page, "Switch profile: Explorer 1").tap();
    await page.getByRole("textbox").fill("Badge scout");
    await page.getByTestId("create-profile").tap();
    await button(page, "Daily adventure").tap();
    await button(page, "Start daily adventure").tap();
    for (let i = 0; i < 4; i++) { await completeCurrent(page); await button(page, "Continue").tap(); }
    await expect(heading(page, "Adventure complete!")).toBeVisible();
    await snapshot(page, info, "daily-complete");
    await openMission(page, catalog.find(m => m.id === "piece-01")!);
    await completeCurrent(page);
    await snapshot(page, info, "mastery-completion");
    await button(page, "Back to worlds").tap();
    await button(page, "Treasure room").tap();
    await expect(button(page, "See evidence for Piece spotter")).toBeVisible();
    await snapshot(page, info, "castle");
    await button(page, "See evidence for Piece spotter").tap();
    await expect(heading(page, "Piece spotter evidence")).toBeVisible();
    await snapshot(page, info, "mastery-evidence");
    scenarios.push("S09");
  });
  await test.step("S03 familiar topics skip introductions without granting mastery", async () => {
    await grownups(page);
    await page.getByRole("checkbox", { name: "Rook Treasure Hunt" }).check();
    await button(page, "Save familiar topics").tap();
    const state = await readState(page);
    const profile = state.profiles.find(p => p.id === state.activeId)!;
    expect(profile.introduced).toContain("rook");
    expect(profile.badges.map(b => b.id)).not.toContain("rook");
    await openMission(page, catalog.find(m => m.id === "rook-01")!);
    await expect(page.getByText("Revisit the introduction", { exact: true })).toBeVisible();
    scenarios.push("S03");
  });
  await test.step("S07 abandon a partially completed route", async () => {
    await square(page, "a1").tap(); await square(page, "d1").tap();
    await expect(page.getByText("Moves: 1 of 3 · 1 goal left", { exact: true })).toBeVisible();
    await button(page, "Back to worlds").tap();
    await openMission(page, catalog.find(m => m.id === "rook-01")!);
    await expect(page.getByText("Moves: 0 of 3 · 2 goals left", { exact: true })).toBeVisible();
    await expect(square(page, "a1")).toHaveAccessibleName(/white rook/);
    await snapshot(page, info, "route-restarted");
    await button(page, "Back to worlds").tap();
    scenarios.push("S07");
  });
  await test.step("S04 reload returns to the saved explorer", async () => {
    await page.reload();
    await expect(button(page, "Switch profile: Badge scout")).toBeVisible();
    await button(page, "Treasure room").tap();
    await expect(button(page, "See evidence for Piece spotter")).toBeVisible();
    scenarios.push("S04");
  });
  await test.step("S08 unfinished outing and rewards survive eight missed days", async () => {
    await page.clock.setFixedTime(new Date("2026-12-02T12:00:00Z"));
    await button(page, "Daily adventure").tap();
    await button(page, "Start daily adventure").tap();
    await completeCurrent(page); await button(page, "Back to daily adventure").tap();
    const before = await readState(page);
    const saved = before.profiles.find(p => p.id === before.activeId)!;
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00Z"));
    await page.reload(); await button(page, "Daily adventure").tap();
    const after = await readState(page);
    const restored = after.profiles.find(p => p.id === after.activeId)!;
    expect(restored.adventure).toEqual(saved.adventure);
    expect(restored.badges).toEqual(saved.badges);
    expect(restored.milestones).toEqual(saved.milestones);
    await snapshot(page, info, "return-after-break");
    scenarios.push("S08");
  });
  await test.step("S10 free exploration exposes all eight mechanics", async () => {
    for (const kind of ["piece", "coordinate", "knight", "rook", "bishop", "danger", "fork", "pawn"]) {
      const mission = catalog.find(m => m.kind === kind)!;
      await openMission(page, mission);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await snapshot(page, info, `mechanic-${kind}`);
      await complete(page, mission); await button(page, "Back to worlds").tap();
    }
    await snapshot(page, info, "worlds");
    scenarios.push("S10");
  });
  await test.step("S11 no-parent heuristic: explicitly simulated missing local voice", async () => {
    await openMission(page, catalog.find(m => m.kind === "pawn")!);
    observations.availableVoiceNames = await page.evaluate(() => "speechSynthesis" in window
      ? speechSynthesis.getVoices().map(v => ({ local: v.localService, language: v.lang })) : []);
    await page.evaluate(() => {
      if ("speechSynthesis" in window) Object.defineProperty(speechSynthesis, "getVoices", { value: () => [] });
    });
    await button(page, "Listen").tap();
    await expect(page.getByText(/(No local English voice is available|Audio isn’t available here)/)).toBeVisible();
    await snapshot(page, info, "no-voice");
    await button(page, "Back to worlds").tap();
    scenarios.push("S11");
  });
  await test.step("S12 parent-child heuristic: outing length, pause and retained journal", async () => {
    await grownups(page);
    await page.getByLabel("Daily adventure and journey length").selectOption("5");
    await button(page, "Pause play").tap();
    await snapshot(page, info, "grownups");
    await button(page, "Today").tap();
    await expect(page.getByTestId("continue-adventure")).toBeDisabled();
    await button(page, "Practice journal").tap();
    await expect(heading(page, "Practice journal")).toBeVisible();
    await snapshot(page, info, "journal");
    await grownups(page); await button(page, "Resume play").tap();
    scenarios.push("S12");
  });
  expect(scenarios.slice().sort()).toEqual(Array.from({ length: 12 }, (_, i) => `S${String(i + 1).padStart(2, "0")}`));
  await writeFile(info.outputPath("observations.json"), JSON.stringify({ ...observations, scenarios, note: "Adult-operated automation, not a child study. Missing voice explicitly simulated." }, null, 2));
});

test("EVAL-03: every runtime mission completes through the rendered player", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-820x1180", "Catalog tour runs once; tablet scenario matrix covers every project.");
  test.setTimeout(300_000);
  await startExplorer(page, "Catalog scout");
  const inventory: {
    id: string; kind: string; title: string; visiblePieces: number; initialLegalActions: number;
    learnerMoves: number | null; targets: string[]; moveLimit: number | null; runtimeCompleted: boolean;
  }[] = [];
  for (const mission of catalog) {
    await test.step(mission.id, async () => {
      await openMission(page, mission);
      await complete(page, mission);
      inventory.push({
        id: mission.id, kind: mission.kind, title: mission.title,
        visiblePieces: mission.kind === "piece" ? 6 : "pieces" in mission ? mission.pieces.length : 0,
        initialLegalActions: actions(mission, initialPosition(mission)).length,
        learnerMoves: solution(mission)?.length ?? null, targets: targetSquares(mission),
        moveLimit: "maxMoves" in mission ? mission.maxMoves : "maxTurns" in mission ? mission.maxTurns : null,
        runtimeCompleted: true,
      });
      await button(page, "Back to worlds").tap();
    });
  }
  expect(new Set(inventory.map(m => m.id)).size).toBe(catalog.length);
  await writeFile(info.outputPath("catalog.json"), JSON.stringify({ revision, inventory }, null, 2));
});
