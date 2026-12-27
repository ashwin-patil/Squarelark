import { expect, test, type Page } from "@playwright/test";
import { gateTest, grownups } from "../fixtures/grownups";
import { openJournal, openPractice } from "../fixtures/navigation";
import { expectOfflineReady, openForOfflinePlay } from "../fixtures/offline";
import { readFile } from "node:fs/promises";
import { createProfile, emptyState, exportBackup, replayJourney, type LearningState } from "../../src/learning";
import { classicStart, readProgress, seedProgress } from "../fixtures/progress";
import { explorer, play } from "../fixtures/recall";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const heading = (p: Page, name: string) => p.getByRole("heading", { name, exact: true });
const square = (p: Page, name: string) => p.getByTestId(`square-${name}`);
async function newExplorer(p: Page, name: string) {
  await p.goto("/");
  await p.getByRole("textbox").fill(name);
  await p.getByTestId("create-profile").click();
  await expect(heading(p, "Your next stop")).toBeVisible();
}
const openTrail = (p: Page) => p.locator("summary").filter({ hasText: "The Knight Trail" }).click();
async function startTrail(p: Page) {
  await openTrail(p);
  await p.getByTestId("continue-knight-trail").click();
}
async function world(p: Page, name: string) {
  await openPractice(p, "Explore worlds");
  await p.getByRole("group", { name: "Worlds" }).getByRole("button", { name: new RegExp(name) }).click();
}
async function solvePiece(p: Page) {
  const pieceHeading = p.getByRole("heading", { level: 1, name: /^Meet the (knight|rook|bishop|pawn|queen|king)$/ });
  await expect(pieceHeading).toBeVisible();
  const title = await pieceHeading.innerText();
  const piece = /^Meet the (knight|rook|bishop|pawn|queen|king)$/.exec(title)?.[1];
  if (!piece) throw new Error(`Expected a piece foundation, got ${title}`);
  await button(p, `Black ${piece}`).click();
  await expect(heading(p, "Nicely explored!")).toBeVisible();
}

gateTest("daily outing resumes, finishes, and links mastery to independent journal entries", async ({ page }, testInfo) => {
  await newExplorer(page, "Robin");
  await grownups(page);
  await page.getByLabel("Daily adventure and journey length").selectOption("5");
  await openPractice(page, "Daily adventure");
  await expect(page.getByText(/^0 of 5 stops explored/)).toBeVisible();
  await button(page, "Start daily adventure").click();
  await solvePiece(page);
  await button(page, "Back to daily adventure").click();
  await expect(page.getByText(/^1 of 5 stops explored/)).toBeVisible();
  const next = await page.locator("section.paper h2").innerText();
  await page.reload();
  await openPractice(page, "Daily adventure");
  await button(page, "Resume daily adventure").click();
  await expect(heading(page, next)).toBeVisible();
  for (let stop = 1; stop < 5; stop++) { await solvePiece(page); await button(page, "Continue").click(); }
  await expect(heading(page, "Adventure complete!")).toBeVisible();
  await button(page, "Treasure").click();
  await expect(page.getByText("Still exploring", { exact: true })).toHaveCount(10);
  await openPractice(page, "Daily adventure");
  await expect(heading(page, "Adventure complete!")).toBeVisible();
  await button(page, "Explore for fun").click();
  await world(page, "Jumping Island");
  await page.getByRole("button", { name: /^Meet the knight / }).click();
  await solvePiece(page);
  await button(page, "Back to worlds").click();
  await button(page, "Treasure").click();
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

test.describe("SQ-35 adaptive outing", () => {
  test.use({ timezoneId: "UTC" });
  test("AC-03: reopens a stale preview for today before saving any stop", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2028-02-28T23:59:00Z"));
    await newExplorer(page, "Robin");
    await button(page, "See daily adventure").click();
    await expect(heading(page, "Daily adventure")).toBeVisible();
    const before = await page.evaluate(readProgress);
    await page.clock.setFixedTime(new Date("2028-02-29T00:01:00Z"));
    await button(page, "Start daily adventure").click();
    await expect(page.getByRole("status").filter({ hasText: "A new day started" })).toBeVisible();
    expect(await page.evaluate(readProgress)).toEqual(before);
    await button(page, "Start daily adventure").click();
    await expect(page.getByRole("heading", { level: 1, name: /^Meet the / })).toBeVisible();
    expect((await page.evaluate(readProgress)).profiles[0].adventure?.localDate).toBe("2028-02-29");
  });

  test("AC-03: preview is optional and a guided stop returns offline the next day", async ({ page, context }) => {
    const state = play(play(explorer(), "place-01"), "move-rook-02", undefined, { assistance: "demonstrated" });
    await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
    await openForOfflinePlay(page);
    await page.evaluate(seedProgress, state);
    await page.reload();
    await button(page, "See daily adventure").click();
    await expect(page.getByText("Guided review · Ahead", { exact: true })).toBeVisible();
    await button(page, "Not now").click();
    await expect(button(page, "Journey map")).toBeVisible();
    await button(page, "Practice").click();
    await expect(button(page, "Explore worlds")).toBeVisible();
    expect((await page.evaluate(readProgress)).profiles[0].adventure).toBeNull();

    await openPractice(page, "Daily adventure");
    await button(page, "Start daily adventure").click();
    await expect(page.locator(".instruction")).toHaveText("Find c3 in the patch, then check.");
    await square(page, "c3").click();
    await button(page, "Check selection").click();
    await button(page, "Done for now").click();
    await expect(page.getByText(/^1 of 4 stops explored/)).toBeVisible();
    const paused = (await page.evaluate(readProgress)).profiles[0];
    expect(paused.adventure?.questions).toContainEqual(paused.history.at(-1)?.question);
    expect(paused.history.at(-1)?.question).toMatchObject({ activityId: "place-01", seed: 2 });
    await expectOfflineReady(page);
    await context.setOffline(true);
    await page.clock.setFixedTime(new Date("2028-03-01T12:00:00Z"));
    await page.reload();
    await button(page, "See daily adventure").click();
    await expect(page.getByText(/^1 of 4 stops explored/)).toBeVisible();
    await button(page, "Resume daily adventure").click();
    await expect(heading(page, "Rook lantern line")).toBeVisible();
    for (const position of ["d4", "d5", "d6", "d7"]) await square(page, position).click();
    await button(page, "Check path").click();
    await expect(heading(page, "Nicely explored!")).toBeVisible();
    await button(page, "Done for now").click();
    const returned = (await page.evaluate(readProgress)).profiles[0];
    expect(returned.adventure).toEqual({ ...paused.adventure, cursor: 2 });
    expect(returned.history.at(-1)).toMatchObject({ localDate: "2028-03-01", assistance: "demonstrated", dailyAdventure: true });
    expect(returned.journey).toEqual(state.profiles[0].journey);
    expect(returned.puzzles).toBeUndefined();
    expect(returned.stars.awards.some(award => award.reason === "daily-set")).toBe(false);
  });
});

test("world missions use selection, blockers, forks and pawn turns without revealing answers", async ({ page }, testInfo) => {
  await newExplorer(page, "Finch");
  await world(page, "Straight & Diagonal Kingdom");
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
  await expect(page.getByText(/doesn’t quite fit/)).toBeVisible();
  await expect(page.getByText("Moves: 0 of 3 · 2 goals left", { exact: true })).toBeVisible();
  await square(page, "d1").focus(); await page.keyboard.press("Enter");
  await expect(page.getByText("Moves: 1 of 3 · 1 goal left", { exact: true })).toBeVisible();
  await expect(square(page, "d1")).toBeFocused();
  await square(page, "d1").click(); await square(page, "d4").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await world(page, "Treasure Traders");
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
  await world(page, "Pattern Academy");
  await page.getByRole("button", { name: /^Two towers at once / }).click();
  await expect(square(page, "c2")).not.toHaveAccessibleName(/goal/);
  await square(page, "a1").click(); await square(page, "c2").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await world(page, "Chess Playground");
  await page.getByRole("button", { name: /^First to the far bank / }).click();
  await square(page, "a6").click(); await square(page, "a7").click();
  await expect(square(page, "h4")).toHaveAccessibleName(/black pawn/);
  await square(page, "a7").click(); await square(page, "a8").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to worlds").click();
  await page.screenshot({ path: testInfo.outputPath("world-atlas.png"), fullPage: true });
  await openJournal(page);
  const entry = page.locator(".history-list li").filter({ hasText: "Watch the tower" }).filter({ hasText: "Completed" });
  await expect(entry).toContainText("With a demonstration");
});

async function installVoices(page: Page, initiallyEmpty = false) {
  await page.addInitScript(empty => {
    const us = { name: "Brook", lang: "en-US", localService: true, voiceURI: "local:brook" };
    const gb = { name: "Willow", lang: "en-GB", localService: true, voiceURI: "local:willow" };
    const excluded = [{ ...gb, localService: false }, { ...us, lang: "fr-FR" }];
    const calls: string[] = [];
    let voices = empty ? [] : [...excluded, us, gb];
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      cancel: () => calls.push("cancel"),
      speak: ({ voice, text, lang, rate }: SpeechSynthesisUtterance) => {
        calls.push(`${voice?.localService}:${voice?.voiceURI}:${lang}:${rate}:${text}`);
      },
    });
    Object.defineProperties(window, {
      speechSynthesis: { value: synth },
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      voiceCalls: { value: calls },
      changeVoices: { value: (count: number) => {
        voices = [...excluded, ...[us, gb].slice(0, count)];
        synth.dispatchEvent(new Event("voiceschanged"));
      } },
    });
  }, initiallyEmpty);
}

const changeVoices = (page: Page, count: number) => page.evaluate(count => {
  if (!("changeVoices" in window) || typeof window.changeVoices !== "function") throw new Error("Missing voice fixture");
  window.changeVoices(count);
}, count);
const voiceCalls = (page: Page) => page.evaluate((): string[] => {
  const calls = "voiceCalls" in window && window.voiceCalls;
  if (!Array.isArray(calls) || !calls.every(call => typeof call === "string")) throw new Error("Missing voice fixture");
  return calls;
});

gateTest("#118 AC-01/02: preview waits for a tap, tracks available local voices and returns to Automatic", async ({ page }) => {
  await installVoices(page, true);
  await page.goto("/");
  await grownups(page);
  const settings = page.getByRole("region", { name: "Listen voice" });
  const picker = settings.getByLabel("Offline English voice");
  await expect(settings).toContainText("No local English voice");
  await expect(button(page, "Preview voice")).toHaveCount(0);
  await changeVoices(page, 2);
  await expect(picker.locator("option")).toHaveText(["Automatic: Brook (en-US)", "Brook (en-US)", "Willow (en-GB)"]);
  await picker.selectOption({ label: "Willow (en-GB)" });
  expect((await voiceCalls(page)).filter(call => call !== "cancel")).toEqual([]);
  await button(page, "Preview voice").press("Enter");
  expect((await voiceCalls(page)).at(-1)).toMatch(/^true:local:willow:en-GB:0\.9:.*g1.*f3.*e4/);
  await button(page, "Stop audio").press("Enter");
  expect((await voiceCalls(page)).at(-1)).toBe("cancel");
  await button(page, "Preview voice").tap();
  await changeVoices(page, 1);
  await expect(settings).toContainText("Using Automatic");
  expect((await voiceCalls(page)).at(-1)).toBe("cancel");
  await button(page, "Preview voice").tap();
  expect((await voiceCalls(page)).at(-1)).toContain("true:local:brook:en-US:");
  await changeVoices(page, 0);
  await expect(settings).toContainText("No local English voice");
  await picker.selectOption("");
  await changeVoices(page, 2);
  await expect(picker).toHaveValue("");
  expect((await voiceCalls(page)).filter(call => call !== "cancel")).toHaveLength(3);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage full", "QuotaExceededError"); };
  });
  await picker.selectOption({ label: "Willow (en-GB)" });
  await expect(settings).toContainText("Voice choice not saved");
  await button(page, "Preview voice").tap();
  expect((await voiceCalls(page)).at(-1)).toContain("true:local:willow:en-GB:");
});

gateTest("#118 AC-02/03: offline Listen remembers the voice outside backups and reads the current lesson", { tag: "@offline" }, async ({ page, context }, info) => {
  await installVoices(page);
  await openForOfflinePlay(page);
  await page.getByTestId("create-profile").click();
  await expect(button(page, "Practice")).toBeVisible();
  const before = await page.evaluate(readProgress);
  await grownups(page);
  await expectOfflineReady(page);
  await context.setOffline(true);
  await page.getByLabel("Offline English voice").selectOption({ label: "Willow (en-GB)" });
  const downloading = page.waitForEvent("download");
  await button(page, "Download backup").click();
  const path = info.outputPath("voice-free-backup.json");
  await (await downloading).saveAs(path);
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual(JSON.parse(exportBackup(before)));
  await page.reload();
  await openPractice(page, "Read the Move");
  await page.getByLabel("Learning stage").selectOption("basics");
  await page.locator(".mission-link").filter({ has: page.getByText("The d-file start", { exact: true }) }).click();
  const progress = await page.evaluate(readProgress);
  expect((await voiceCalls(page)).filter(call => call !== "cancel")).toEqual([]);
  await button(page, "Listen").tap();
  const initial = (await voiceCalls(page)).at(-1);
  expect(initial).toMatch(/^true:local:willow:en-GB:0\.9:.*file.*rank/i);
  await button(page, "Stop audio").tap();
  await button(page, "Listen").tap();
  expect((await voiceCalls(page)).slice(-3)).toEqual(["cancel", "cancel", initial]);
  expect(await page.evaluate(readProgress)).toEqual(progress);
  await button(page, "Get a hint").tap();
  const hint = await page.locator(".hint-message").innerText();
  expect((await voiceCalls(page)).at(-1)).toBe("cancel");
  await button(page, "Listen").tap();
  expect((await voiceCalls(page)).at(-1)).toBe(`true:local:willow:en-GB:0.9:${hint}`);
  await button(page, "Stop audio").tap();
  await changeVoices(page, 0);
  await button(page, "Listen").tap();
  await expect(page.getByText(/No local English voice/)).toBeVisible();
  expect((await voiceCalls(page)).at(-1)).toBe("cancel");
  await changeVoices(page, 1);
  await button(page, "Listen").tap();
  await expect(page.getByText(/Using Automatic/)).toBeVisible();
  expect((await voiceCalls(page)).at(-1)).toBe(`true:local:brook:en-US:0.9:${hint}`);
  await button(page, "Stop audio").tap();
  await page.evaluate(() => {
    const speak = speechSynthesis.speak;
    speechSynthesis.speak = utterance => {
      speechSynthesis.speak = speak;
      throw new Error(`Failed to play ${utterance.lang}`);
    };
  });
  await button(page, "Listen").tap();
  await expect(page.getByText(/Audio couldn’t play/)).toBeVisible();
  await expect(page.locator(".hint-message")).toHaveText(hint);
  await button(page, "Listen").tap();
  await button(page, "Back to Read the Move").tap();
  expect((await voiceCalls(page)).at(-1)).toBe("cancel");
});

gateTest("grown-up changes protect unrelated explorers and require confirmation before backup replacement", async ({ page }, testInfo) => {
  await newExplorer(page, "Acorn");
  await startTrail(page);
  await button(page, "Knight").click();
  await button(page, "Back to Adventure").click();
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
  await button(page, "Adventure").click(); await expect(page.getByTestId("continue-journey")).toBeDisabled();
  await button(page, "Treasure").click();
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
  await openTrail(page);
  await expect(heading(page, "Find a square")).toBeVisible();
  await grownups(page);
  await button(page, "Reset learning progress").click(); await button(page, "Confirm reset").click();
  await expect(page.getByText("Acorn’s learning progress was reset. Other explorers were not changed.", { exact: true })).toBeVisible();
  await page.getByLabel("Select backup to restore").setInputFiles(backupPath);
  await expect(heading(page, "Replace all explorers?")).toBeVisible();
  await expect(button(page, "Switch profile: Acorn")).toBeVisible();
  await button(page, "Confirm replace all").click();
  await button(page, "Fern").click(); await button(page, "Switch profile: Fern").click();
  await button(page, "Acorn").click(); await openTrail(page); await expect(heading(page, "Find a square")).toBeVisible();
});

test("help alone does not count as practice and survives leaving and refreshing an unfinished mission", async ({ page }) => {
  await newExplorer(page, "Pip");
  await startTrail(page);
  await button(page, "Get a hint").click();
  await expect(button(page, "Show me")).toBeVisible();
  await page.reload();
  await openJournal(page);
  await expect(page.getByText("0 practice days", { exact: true })).toBeVisible();
  await button(page, "Adventure").click(); await startTrail(page);
  await expect(button(page, "Show me")).toBeVisible();
  await button(page, "Knight").click();
  await button(page, "Back to Adventure").click(); await openJournal(page);
  await expect(page.locator(".history-list li").filter({ hasText: "Completed" })).toContainText("With a hint");
});

gateTest("a stale mission remains retryable without overwriting another tab's changes", async ({ page, context }) => {
  await newExplorer(page, "Jay");
  await startTrail(page);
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
  await button(page, "Back to Adventure").click(); await openJournal(page);
  await expect(page.locator(".history-list li").filter({ hasText: "Completed" })).toHaveCount(1);
});

gateTest("a nickname edit in another tab keeps a first-stop journey answer retryable", async ({ page, context }) => {
  await newExplorer(page, "Fern");
  await page.getByTestId("continue-journey").click();
  const other = await context.newPage();
  await other.goto("/");
  await grownups(other);
  await other.getByLabel("Nickname", { exact: true }).fill("Moss");
  await button(other, "Save explorer details").click();
  await expect(button(other, "Switch profile: Moss")).toBeVisible();
  await button(page, "Pawn").click();
  await button(page, "Read latest saved progress").click();
  await button(page, "Retry saving this action").click();
  await expect(button(page, "Next: Pawn parcel path")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0]).toMatchObject({
    name: "Moss", history: [{ activityId: "piece-04", journeyPosition: 0, journeyRun: 0 }],
  });
});

for (const route of ["classic", "replayed", "new", "hinted"]) {
  gateTest(`reading a reset in another tab closes the ${route} journey at the same cursor`, async ({ page, context }) => {
    await page.goto("/");
    await expect(page.getByTestId("create-profile")).toBeVisible();
    if (route === "classic") await page.evaluate(seedProgress, classicStart);
    else {
      const state = createProfile(emptyState(), "Fern", "owl");
      await page.evaluate(seedProgress, route === "replayed" ? replayJourney(state, state.activeId!) : state);
    }
    await page.reload();
    await page.getByTestId("continue-journey").click();
    await expect(heading(page, route === "classic" ? "Follow the lanterns" : "Meet the pawn")).toBeVisible();
    if (route === "hinted") {
      await button(page, "Get a hint").click();
      await expect(button(page, "Show me")).toBeVisible();
    }

    const other = await context.newPage();
    await other.goto("/");
    await grownups(other);
    await button(other, "Reset learning progress").click();
    await button(other, "Confirm reset").click();
    await expect(other.getByText(/Fern’s learning progress was reset/)).toBeVisible();

    if (route === "classic") {
      for (const id of ["c2", "c3", "c4"]) await square(page, id).click();
      await button(page, "Check selection").click();
    } else await button(page, "Pawn").click();
    await expect(page.getByText(/Change not saved\. Another tab/)).toBeVisible();
    await expect(button(page, "Retry saving this action")).toBeVisible();
    await button(page, "Read latest saved progress").click();
    await expect(page.locator(".journey-entry").getByRole("heading", { level: 2 })).toHaveText("Meet the pawn");
    await expect(button(page, "Retry saving this action")).toHaveCount(0);
    expect((await page.evaluate(readProgress)).profiles[0]).toMatchObject({ history: [], journey: { cursor: 0, run: 0 } });
    await page.getByTestId("continue-journey").click();
    await expect(button(page, "Get a hint")).toBeVisible();
    await button(page, "Pawn").click();
    await expect(button(page, "Next: Pawn parcel path")).toBeVisible();
    expect((await page.evaluate(readProgress)).profiles[0].history).toMatchObject([
      { activityId: "piece-04", journeyPosition: 0, journeyRun: 0, assistance: "independent" },
    ]);
  });
}

gateTest("backup from a stale tab includes another tab's saved progress and new explorers", async ({ page, context }, testInfo) => {
  await newExplorer(page, "Zoë 🦉");
  await grownups(page);
  const other = await context.newPage();
  await other.goto("/");
  await startTrail(other);
  await button(other, "Knight").click();
  await expect(heading(other, "Nicely explored!")).toBeVisible();
  await button(other, "Back to Adventure").click();
  await button(other, "Switch profile: Zoë 🦉").click();
  await other.getByRole("textbox").fill("Wren");
  await other.getByTestId("create-profile").click();
  await expect(button(other, "Switch profile: Wren")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await button(page, "Download backup").click();
  const path = testInfo.outputPath("latest-explorers.json");
  await (await downloading).saveAs(path);
  const backup: { state: LearningState } = JSON.parse(await readFile(path, "utf8"));
  expect(backup.state.profiles.map(p => p.name)).toEqual(["Zoë 🦉", "Wren"]);
  expect(backup.state.profiles[0].history.some(e => e.activityId === "piece-01" && e.outcome === "completed")).toBe(true);
  await expect(button(page, "Switch profile: Zoë 🦉")).toBeVisible();
  await page.reload();
  await expect(button(page, "Switch profile: Wren")).toBeVisible();
});

gateTest("oversized backups report an error without downloading or replacing explorers", async ({ page }) => {
  await newExplorer(page, "Acorn");
  await startTrail(page);
  await button(page, "Knight").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to Adventure").click();
  await grownups(page);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("squarelark", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("progress", "readwrite"), store = tx.objectStore("progress");
        const read = store.get("local");
        read.onsuccess = () => {
          const state: LearningState = read.result;
          state.profiles[0].history[0].title = "x".repeat(10_000_000);
          state.revision++;
          store.put(state, "local");
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  });
  let downloads = 0;
  page.on("download", () => { downloads++; });
  await button(page, "Download backup").click();
  await expect(page.getByRole("alert").filter({ hasText: "10 MB" })).toBeVisible();
  expect(downloads).toBe(0);
  await page.getByLabel("Select backup to restore").setInputFiles({
    name: "oversized-unicode.json", mimeType: "application/json", buffer: Buffer.from("é".repeat(5_000_001)),
  });
  await expect(page.getByRole("alert").filter({ hasText: "10 MB" })).toBeVisible();
  await expect(heading(page, "Replace all explorers?")).toHaveCount(0);
  await page.reload();
  await expect(button(page, "Switch profile: Acorn")).toBeVisible();
});

gateTest("unavailable storage is explicit and temporary play can be rescued without claiming to be saved", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
  });
  await newExplorer(page, "Temporary explorer");
  await expect(page.getByText("Temporary play — not saved.", { exact: true })).toBeVisible();
  await startTrail(page);
  await button(page, "Knight").click();
  await expect(heading(page, "Nicely explored!")).toBeVisible();
  await button(page, "Back to Adventure").click();
  await grownups(page);
  await button(page, "Download backup").click();
  await expect(page.getByRole("alert").filter({ hasText: "backup could not be prepared" })).toBeVisible();
  const downloading = page.waitForEvent("download");
  await button(page, "Download temporary-play backup").click();
  const path = testInfo.outputPath("temporary-explorers.json");
  await (await downloading).saveAs(path);
  const backup: { state: LearningState } = JSON.parse(await readFile(path, "utf8"));
  expect(backup.state.profiles[0].name).toBe("Temporary explorer");
  expect(backup.state.profiles[0].history.some(e => e.activityId === "piece-01" && e.outcome === "completed")).toBe(true);
  await page.reload();
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await expect(button(page, "Temporary explorer")).toHaveCount(0);
});
