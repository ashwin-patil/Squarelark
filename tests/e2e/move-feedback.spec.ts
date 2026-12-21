import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { classicStops, journeyStops } from "../../src/journey";
import { beginVision, createProfile, emptyState, migrate, recordEvent, type RecordInput } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { classicStart, readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const result = (page: Page) => page.getByTestId("move-result");
const awards = (page: Page) => page.getByTestId("new-lesson-awards");
const success = (page: Page) => page.locator(".success");

async function create(page: Page) {
  await page.goto("/");
  await page.getByTestId("create-profile").click();
}

async function installSpeechSpy(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperties(window, {
      lastMoveFeedbackSpeech: { value: "", writable: true },
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      speechSynthesis: { value: {
        getVoices: () => [{ lang: "en-US", localService: true }],
        speak: (utterance: SpeechSynthesisUtterance) => Reflect.set(window, "lastMoveFeedbackSpeech", utterance.text),
        cancel: () => undefined,
      } },
    });
  });
}

async function lastSpeech(page: Page) {
  return page.evaluate(() => Reflect.get(window, "lastMoveFeedbackSpeech") as string);
}

async function openTrail(page: Page) {
  await page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
  await page.getByTestId("continue-knight-trail").click();
}

async function reachHungryKnight(page: Page) {
  await openTrail(page);
  await button(page, "Knight").click();
  await button(page, "Continue").click();
  await square(page, "d4").press("Enter");
  await button(page, "Continue").click();
}

async function rejectNextWrite(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Test write failure", "QuotaExceededError");
    };
  });
}

async function evidence(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
  await info.attach(name, { path, contentType: "image/png" });
}

function complete(activityId: string, extra: Partial<RecordInput> = {}): RecordInput {
  return { id: crypto.randomUUID(), activityId, sessionId: activityId, now: new Date(),
    outcome: "completed", assistance: "independent", ...extra };
}

async function seedJourney(page: Page, cursor: number, classic = false) {
  let state = classic ? migrate(classicStart) : createProfile(emptyState(), "Scout", "owl");
  const id = state.activeId!;
  for (const [journeyPosition, stop] of (classic ? classicStops : journeyStops).slice(0, cursor).entries()) {
    state = recordEvent(state, id, complete(stop.id, { journeyPosition }));
  }
  if (classic) state = beginVision(state, id);
  await page.evaluate(seedProgress, state);
  await page.reload();
}

test("AC-01/03: piece retry shows the clue and a double tap solves only once", async ({ page }, info) => {
  await create(page);
  await page.getByTestId("continue-journey").tap();
  await button(page, "Rook").tap();
  await expect(page.locator(".play").getByText(/That’s the rook/)).toContainText(/round head/i);
  await expect(result(page)).toHaveCount(0);
  await evidence(page, info, "piece-rule-retry");
  await button(page, "Pawn").evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  await expect(result(page)).toContainText("You found the pawn.");
  await expect(awards(page)).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0].history.filter(e => e.outcome === "completed")).toHaveLength(1);
  await evidence(page, info, "piece-result");
  await button(page, "Done for now").press("Enter");
  await page.reload();
  await expect(page.locator(".journey-entry").getByRole("heading", { name: "Pawn parcel path" })).toBeVisible();
});

test("AC-01: initial Listen includes the visible piece discovery clue", async ({ page }) => {
  await installSpeechSpy(page);
  await create(page);
  await page.getByTestId("continue-journey").tap();
  const before = await page.evaluate(readProgress);
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toMatch(/round head/i);
  expect(await page.evaluate(readProgress)).toEqual(before);
});

test("AC-01: initial Listen explains a file is a column", async ({ page }) => {
  await installSpeechSpy(page);
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, 0, true);
  await page.getByTestId("continue-journey").tap();
  await expect(page.getByRole("heading", { name: "Follow the lanterns" })).toBeVisible();
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toMatch(/a file is a column/i);
});

test("AC-01: the king safety lesson explains why the king cannot land on an attacked square", async ({ page }, info) => {
  await create(page);
  await openPractice(page, "Explore worlds");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /King Rescue/ }).click();
  await page.locator(".mission-link").filter({ hasText: "Give the king room" }).click();
  await square(page, "e1").tap();
  await square(page, "f1").tap();
  await expect(page.locator(".feedback-error")).toContainText(/king.*attacked/i);
  await expect(page.getByTestId("board-error-cue")).toContainText(/king.*attacked/i);
  await expect(result(page)).toHaveCount(0);
  await evidence(page, info, "king-safety-retry");
  await expect(page.getByTestId("board-error-cue")).toHaveCount(0);
  await expect(page.locator(".feedback")).toContainText(/king.*attacked/i);
});

test("AC-01/03: a knight capture lights up only after saving, and replay never re-awards the keepsake", async ({ page }, info) => {
  await installSpeechSpy(page);
  await create(page);
  const trail = () => page.locator("summary").filter({ hasText: "The Knight Trail" }).click();
  await reachHungryKnight(page);
  await square(page, "d4").tap();
  await square(page, "f4").tap();
  await expect(page.getByText(/That move doesn’t quite fit.*in an L/)).toBeVisible();
  await button(page, "Get a hint").click();
  await button(page, "Show me").click();
  await expect(result(page)).toHaveCount(0);
  await button(page, "Restart board").click();
  await expect(awards(page)).toHaveCount(0);
  await square(page, "d4").tap();
  await rejectNextWrite(page);
  await square(page, "e6").tap();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(success(page)).toHaveCount(0);
  await expect(awards(page)).toHaveCount(0);
  await button(page, "Retry saving this action").press("Enter");
  await expect(result(page)).toContainText("Your knight hopped to e6 and caught the pawn.");
  const keepsake = "First knight trophy and golden castle pennant";
  await expect(awards(page)).toContainText(keepsake);
  await expect(success(page).getByRole("heading", { name: "Your first knight trophy!" })).toHaveAccessibleDescription(`Your knight hopped to e6 and caught the pawn. ${keepsake}`);
  await button(page, "Listen").press("Enter");
  const speech = await lastSpeech(page);
  const updates = await page.getByRole("list", { name: "New explorer rewards" }).getByRole("listitem").allTextContents();
  expect(speech).toContain(`Your knight hopped to e6 and caught the pawn. ${keepsake}.`);
  for (const label of updates) expect(speech).toContain(`${label.trim().replace(/ Reveal$/, "")}.`);
  expect(speech).toContain("+5 Lark Stars.");
  expect(speech).toContain("Jumping Island:");
  expect(speech).toContain("A wing flutter for a new milestone!");
  await evidence(page, info, "knight-result-and-new-keepsake");
  await button(page, "Back to Adventure").click();
  await trail();
  await button(page, "Replay The hungry knight").click();
  await square(page, "d4").tap();
  await square(page, "e6").tap();
  await expect(result(page)).toContainText("e6");
  await expect(awards(page)).toHaveCount(0);
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).not.toMatch(/trophy|pennant|badge/i);
  await expect(success(page).getByRole("heading")).toHaveAccessibleDescription("Your knight hopped to e6 and caught the pawn.");
});

test("AC-01: an accepted retry does not announce a keepsake earned in another tab", async ({ page, context }) => {
  await create(page);
  await reachHungryKnight(page);
  const other = await context.newPage();
  await other.goto("/");
  await openTrail(other);
  await expect(other.getByRole("heading", { name: "The hungry knight" })).toBeVisible();
  await square(other, "d4").tap();
  await square(other, "e6").tap();
  await expect(awards(other)).toContainText(/trophy.*pennant/i);

  await square(page, "d4").tap();
  await square(page, "e6").tap();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await button(page, "Read latest saved progress").click();
  await button(page, "Retry saving this action").click();
  await expect(result(page)).toContainText("e6");
  await expect(awards(page)).toHaveCount(0);
});

test("AC-01: temporary play shows the move but never announces a durable keepsake", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Test storage denial", "SecurityError"); } });
  });
  await create(page);
  await reachHungryKnight(page);
  await square(page, "d4").tap();
  await square(page, "e6").tap();
  await expect(result(page)).toContainText("e6");
  await expect(page.getByText("Temporary play — not saved.", { exact: true })).toBeVisible();
  await expect(awards(page)).toHaveCount(0);
  await expect(success(page)).not.toContainText(/trophy|pennant|saved/i);
  await expect(page.getByRole("list", { name: "New explorer rewards" })).toHaveCount(0);
  await expect(button(page, "Reveal daily sticker")).toHaveCount(0);
  await expect(success(page)).toContainText("A little lark cheer!");
  await button(page, "Done for now").click();
  await button(page, "Treasure").click();
  await expect(page.getByText("Stickers are only collected in saved play.")).toBeVisible();
  await expect(page.getByText(/stays yours after a break|stay yours after a break/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Open sticker|Close sticker/ })).toHaveCount(0);
});

test("AC-01: an independently earned mastery badge appears with the completed board result", async ({ page }) => {
  await installSpeechSpy(page);
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  let state = createProfile(emptyState(), "Scout", "owl");
  for (const activityId of ["rook-02", "rook-03"]) state = recordEvent(state, state.activeId!, complete(activityId));
  await page.evaluate(seedProgress, state);
  await page.reload();
  await openPractice(page, "Explore worlds");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Straight & Diagonal Kingdom/ }).click();
  await page.getByRole("button", { name: /^Around the garden wall / }).click();
  await square(page, "a1").press("Enter");
  await square(page, "d1").press("Enter");
  await expect(page.getByText("Moves: 1 of 3 · 1 goal left", { exact: true })).toBeVisible();
  await square(page, "d1").press("Enter");
  await expect(page.getByText("Rook selected on d1. Choose a destination.", { exact: true })).toBeVisible();
  await square(page, "d4").press("Enter");
  await expect(result(page)).toContainText("Your rook reached d4.");
  await expect(awards(page)).toContainText(/Rook traveler/i);
  await expect(success(page)).toContainText("A wing flutter for a new milestone!");
  await expect(success(page).getByRole("heading", { name: "Nicely explored!" })).toHaveAccessibleDescription(/rook reached d4.*Rook traveler/i);
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toMatch(/rook reached d4.*Rook traveler/i);
});

async function touch(target: ReturnType<Page["locator"]>, dx: number, dy: number, cancel = false) {
  const pointer = { pointerType: "touch", isPrimary: true, pointerId: 7, button: 0 };
  await target.dispatchEvent("pointerdown", { ...pointer, buttons: 1, clientX: 250, clientY: 100 });
  await target.dispatchEvent(cancel ? "pointercancel" : "pointerup", {
    ...pointer, buttons: 0, clientX: 250 + dx, clientY: 100 + dy,
  });
}

test("AC-01: Vision waits for the accepted a4 write, then advances one marker on swipe", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, 4, true);
  await button(page, "Journey map").click();
  await button(page, "Vision practice, Current stop, recommended next").click();
  await square(page, "b4").tap();
  await expect(page.getByText(/That was b4.*file.*rank/)).toBeVisible();
  await expect(square(page, "b4").locator('[data-answer="wrong"]')).toBeVisible();
  await expect(page.locator(".error-path, .answer-arrow")).toHaveCount(0);
  await expect(result(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Marker placed on a4!" })).toHaveCount(0);
  const before = await page.evaluate(readProgress);
  await rejectNextWrite(page);
  await square(page, "a4").tap();
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Marker placed on a4!" })).toHaveCount(0);
  await expect(square(page, "a4")).not.toHaveAccessibleName(/marker placed/i);
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await expect(button(page, "Next: Marker 2 of 4")).toHaveCount(0);
  expect(await page.evaluate(readProgress)).toEqual(before);
  await button(page, "Retry saving this action").press("Enter");
  await expect(result(page)).toContainText(/lantern.*a4/i);
  await expect(page.getByRole("heading", { name: "Marker placed on a4!" })).toBeVisible();
  await expect(square(page, "a4")).toHaveAccessibleName(/marker placed/i);
  await expect(square(page, "a4").locator('[data-answer="correct"]')).toBeVisible();
  const after = await page.evaluate(readProgress);
  expect(after.profiles[0].vision.round?.cursor).toBe(1);
  expect(after.profiles[0].history.slice(before.profiles[0].history.length).map(event => event.outcome)).toEqual(["completed"]);
  await expect(awards(page)).toHaveCount(0);
  await touch(result(page), -85, 100);
  await touch(result(page), -150, 0, true);
  await expect(button(page, "Next: Marker 2 of 4")).toBeVisible();
  await touch(result(page), -150, 0);
  await expect(page.getByRole("heading", { name: "Find b4" })).toBeVisible();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await expect(result(page)).toHaveCount(0);
});

test("AC-02: cancel a started trace, then deliberately solve before an outing break", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, 3);
  await page.getByTestId("continue-journey").tap();
  await page.getByRole("group", { name: "Chessboard" }).scrollIntoViewIfNeeded();
  const start = await square(page, "b7").boundingBox();
  const end = await square(page, "b8").boundingBox();
  if (!start || !end) throw new Error("Both trace squares must be on the board.");
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 4 });
  await expect(page.getByTestId("drawn-path")).toHaveAttribute("d", /^M.+L/);
  await expect(button(page, "Check path")).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.getByText("Drawing cancelled. Start again at the piece, or tap the squares.")).toBeVisible();
  await expect(page.getByTestId("drawn-path")).toHaveCount(0);
  await expect(button(page, "Check path")).toBeDisabled();
  await expect(result(page)).toHaveCount(0);
  await evidence(page, info, "cancelled-drawing");
  await expect(page.getByRole("heading", { name: "A star at the far bank" })).toBeVisible();
  for (const name of ["b7", "b8"]) await square(page, name).press("Enter");
  await button(page, "Check path").press("Enter");
  await expect(result(page)).toContainText("b8");
  await expect(button(page, "Keep going")).toBeVisible();
  await button(page, "Done for now").tap();
  await expect(page.getByRole("button", { name: new RegExp(`^${journeyStops[4].title}, Current stop`) })).toBeVisible();
});

test("AC-02: the new result stays visible at a world boundary until the named Next is used", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  await seedJourney(page, journeyStops.findIndex(stop => stop.id === "place-01"));
  await button(page, "Continue anyway").click();
  await square(page, "b4").tap();
  await expect(page.locator("[data-answer], .square-check")).toHaveCount(0);
  await button(page, "Check selection").tap();
  await expect(result(page)).toContainText("b4");
  await expect(square(page, "b4")).toHaveAccessibleName(/correct answer/);
  await expect(success(page)).toContainText("Straight & Diagonal Kingdom");
  await button(page, "Next: Meet the rook").press("Enter");
  await expect(page.getByRole("heading", { name: "Meet the rook" })).toBeVisible();
  await expect(result(page)).toHaveCount(0);
});

test("AC-01/02/03: silent notation names the rule and preserves a static result after a save retry", async ({ page }, info) => {
  const reduced = info.project.name === "tablet-webkit";
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.addInitScript(() => { if ("speechSynthesis" in window) {
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => [] });
  } });
  await create(page);
  await openPractice(page, "Read the Move");
  await button(page, "Continue: A pawn called e4").click();
  await square(page, "e2").tap();
  await square(page, "e3").tap();
  await expect(page.getByText(/That legal move is e3, not e4.*e4.*destination/i)).toBeVisible();
  await expect(square(page, "e3").locator('[data-answer="wrong"]')).toBeVisible();
  await expect(page.locator(".error-path, [data-testid=illegal-move-visual], .board-rule-pill")).toHaveCount(0);
  await expect(result(page)).toHaveCount(0);
  await evidence(page, info, "notation-rule-retry");
  await button(page, "Restart board").click();
  await expect(page.locator("[data-answer]")).toHaveCount(0);
  await square(page, "e2").press("Enter");
  await rejectNextWrite(page);
  await square(page, "e4").press("Enter");
  await expect(button(page, "Retry saving this action")).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await button(page, "Retry saving this action").press("Enter");
  await expect(result(page)).toContainText("e4");
  await expect(awards(page)).toHaveCount(0);
  expect(await result(page).locator("svg").evaluate(el => getComputedStyle(el).animationName === "none")).toBe(reduced);
  await evidence(page, info, "notation-result");
  await button(page, "Next example").press("Enter");
  await expect(page.getByRole("heading", { name: "The d-file start" })).toBeVisible();
  await expect(result(page)).toHaveCount(0);
});
