import { expect, test, type Page } from "@playwright/test";
import { createProfile, emptyState, recordEvent } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const retry = (page: Page) => page.locator(".feedback .feedback-error");

async function openNotation(page: Page, stage: "basics" | "complete" | "records", title: string, seed = false) {
  await page.goto("/");
  if (seed) {
    await expect(page.getByTestId("create-profile")).toBeVisible();
    let state = createProfile(emptyState(), "Scout", "owl");
    for (const activityId of ["rook-01", "rook-02", "rook-03"]) {
      state = recordEvent(state, state.activeId!, { id: crypto.randomUUID(), activityId, sessionId: activityId,
        now: new Date(), outcome: "completed", assistance: "independent" });
    }
    // Saved evidence can predate the badge; the next accepted completion evaluates it.
    state.profiles[0].badges = [];
    await page.evaluate(seedProgress, state);
    await page.reload();
  } else await page.getByTestId("create-profile").click();
  await openPractice(page, "Read the Move");
  await page.getByLabel("Learning stage").selectOption(stage);
  await page.locator(".mission-link").filter({ has: page.getByText(title, { exact: true }) }).click();
}

for (const { title, attempts, to, clue } of [
  { title: "Choose the file", attempts: ["f1"], to: "d2", clue: /start.*file b|b-file/i },
  { title: "Choose the rank", attempts: ["a3"], to: "a2", clue: /start.*rank 1|first rank/i },
  { title: "File and rank together", attempts: ["a5", "e1"], to: "c3", clue: /start.*a1/i },
]) {
  test(`AC-01: ${title} retries point to the starting piece, not the reached square`, async ({ page }) => {
    await openNotation(page, "complete", title);
    for (const from of attempts) {
      await square(page, from).tap();
      await square(page, to).tap();
      await expect(retry(page)).toContainText(clue);
      await expect(retry(page)).not.toContainText("is the destination");
      await expect(page.getByTestId("move-result")).toHaveCount(0);
    }
  });
}

async function installSpeechSpy(page: Page) {
  await page.addInitScript(() => {
    const calls: string[] = [];
    Object.defineProperties(window, {
      notationSpeechCalls: { value: calls },
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      speechSynthesis: { value: {
        getVoices: () => [{ lang: "en-US", localService: true }],
        speak: (utterance: SpeechSynthesisUtterance) => calls.push(utterance.text),
        cancel: () => calls.push("cancel"),
      } },
    });
  });
}

async function lastSpeech(page: Page) {
  return page.evaluate(() => {
    const calls = "notationSpeechCalls" in window ? window.notationSpeechCalls : undefined;
    if (!Array.isArray(calls) || !calls.every(call => typeof call === "string")) throw new Error("Missing speech spy.");
    return calls.at(-1);
  });
}

for (const { title, clue } of [
  { title: "A pawn called e4", clue: /file.*rank/i },
  { title: "The d-file start", clue: /file.*rank/i },
  { title: "N is for knight", clue: /N for knight/i },
]) {
  test(`AC-01: initial Listen explains ${title} without recording help`, async ({ page }) => {
    await installSpeechSpy(page);
    await openNotation(page, "basics", title);
    const before = await page.evaluate(readProgress);
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toMatch(clue);
    expect(await page.evaluate(readProgress)).toEqual(before);
    if (title === "A pawn called e4") {
      await square(page, "e2").tap();
      await square(page, "e3").tap();
      await expect(retry(page)).toContainText("e3");
      const afterRetry = await page.evaluate(readProgress);
      expect(afterRetry.profiles[0].pendingHelp["notation-pawns-01"]).toBe("demonstrated");
      await button(page, "Back to Read the Move").click();
      await page.locator(".mission-link").filter({ has: page.getByText(title, { exact: true }) }).click();
      await button(page, "Listen").press("Enter");
      expect(await lastSpeech(page)).toMatch(clue);
      expect(await page.evaluate(readProgress)).toEqual(afterRetry);
    }
  });
}

for (const { title, stage, from, to, clue } of [
  { title: "N is for knight", stage: "basics", from: "f2", to: "f3", clue: /N (means|stands for|names|is for) (the )?knight/i },
  { title: "White castles queenside", stage: "complete", from: "e1", to: "d1", clue: /king and rook.*together/i },
  { title: "White castles queenside", stage: "complete", from: "e1", to: "g1", clue: /O-O-O.*queen.?s side/i },
] as const) {
  test(`AC-01: ${from}-${to} in ${title} identifies the missed rule`, async ({ page }) => {
    await openNotation(page, stage, title);
    await square(page, from).tap();
    await square(page, to).tap();
    await expect(retry(page)).toContainText(clue);
    await expect(page.getByTestId("move-result")).toHaveCount(0);
  });
}

test("AC-01: a wrong promotion names the piece to choose", async ({ page }) => {
  await openNotation(page, "complete", "Promote to a queen");
  await square(page, "a7").tap();
  await square(page, "a8").tap();
  await button(page, "Knight").click();
  await expect(retry(page)).toContainText(/=Q.*choose.*queen/i);
  await expect(page.getByTestId("move-result")).toHaveCount(0);
});

test("AC-01: quiet promotion shows and reads the new piece without an unearned badge", async ({ page }) => {
  await installSpeechSpy(page);
  await openNotation(page, "complete", "Promote to a queen");
  await square(page, "a7").tap();
  await square(page, "a8").tap();
  await button(page, "Queen").click();
  await expect(page.getByTestId("move-result")).toContainText(/a8.*became a queen/i);
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toMatch(/a8.*became a queen/i);
  expect(await lastSpeech(page)).not.toMatch(/badge/i);
  await expect(page.getByTestId("new-lesson-awards")).toHaveCount(0);
});

test("AC-01: capture promotion describes the new piece and a newly saved mastery badge", async ({ page }, info) => {
  await installSpeechSpy(page);
  await openNotation(page, "complete", "Promote to a bishop", true);
  expect((await page.evaluate(readProgress)).profiles[0].badges).toEqual([]);
  await square(page, "g7").tap();
  await square(page, "h8").tap();
  await button(page, "Bishop").click();
  await expect(page.getByTestId("move-result")).toContainText(/captured.*h8.*became a bishop/i);
  const description = /captured.*h8.*became a bishop.*New badge: Rook traveler/i;
  await expect(page.getByRole("heading", { name: "Notation explored!" })).toHaveAccessibleDescription(description);
  await expect(page.getByTestId("new-lesson-awards")).toHaveText("New badge: Rook traveler");
  expect((await page.evaluate(readProgress)).profiles[0].badges.map(badge => badge.id)).toEqual(["rook"]);
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toMatch(description);
  await info.attach("capture-promotion-and-badge", { body: await page.screenshot({ fullPage: true, animations: "disabled" }), contentType: "image/png" });
});

async function rejectNextWrite(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Test write failure", "QuotaExceededError");
    };
  });
}

test("AC-02: prior notation help does not displace a newly reached record question", async ({ page }) => {
  await installSpeechSpy(page);
  await openNotation(page, "records", "Black's first move");
  await button(page, "Get a hint").click();
  await expect(page.locator(".hint-message")).toBeVisible();
  await square(page, "e7").tap();
  await square(page, "e5").tap();
  const question = page.getByRole("heading", { name: "Whose move did you just play?" });
  await expect(question).toBeFocused();
  await button(page, "Listen").press("Enter");
  expect(await lastSpeech(page)).toBe(await question.innerText());
});

for (const stage of ["hint", "demonstration"] as const) {
  test(`AC-01/02: Listen reads the current notation ${stage}, not the previous retry`, async ({ page }) => {
    await installSpeechSpy(page);
    await openNotation(page, "basics", "The d-file start");
    await square(page, "d2").tap();
    await square(page, "d3").tap();
    await expect(retry(page)).toContainText("d3");
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toContain("d3");
    await button(page, "Stop audio").press("Enter");

    await rejectNextWrite(page);
    await button(page, "Get a hint").click();
    await expect(page.getByText(/Change not saved/)).toBeVisible();
    await expect(page.locator(".hint-message")).toHaveCount(0);
    await expect(retry(page)).toContainText("d3");
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toContain("d3");
    await button(page, "Stop audio").press("Enter");

    await button(page, "Get a hint").click();
    if (stage === "demonstration") await button(page, "Show me").click();
    const cue = page.locator(".hint-message");
    await expect(cue).toContainText(stage === "hint" ? /destination|file/ : /d2 to d4/);
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toBe(await cue.innerText());
    await expect(retry(page)).toHaveCount(0);
    await square(page, "d2").press("Enter");
    await expect(button(page, "Listen")).toBeVisible();
    expect(await lastSpeech(page)).toBe("cancel");
  });

  test(`AC-01/02: Listen starts with the record question, then reads accepted ${stage} guidance`, async ({ page }) => {
    await installSpeechSpy(page);
    await openNotation(page, "records", "Black's first move");
    await square(page, "e7").tap();
    await square(page, "e5").tap();
    const question = page.getByRole("heading", { name: "Whose move did you just play?" });
    await expect(question).toBeFocused();
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toBe(await question.innerText());
    await button(page, "Stop audio").press("Enter");

    await button(page, "White, move 1").click();
    await expect(retry(page)).toContainText("count the dots");
    await rejectNextWrite(page);
    await button(page, "Get a hint").click();
    await expect(page.getByText(/Change not saved/)).toBeVisible();
    await expect(page.locator(".hint-message")).toHaveCount(0);
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toContain("count the dots");
    await button(page, "Stop audio").press("Enter");

    await button(page, "Get a hint").click();
    if (stage === "demonstration") await button(page, "Show me").click();
    const cue = page.locator(".hint-message");
    await expect(cue).toContainText(stage === "hint" ? /1\.\.\./ : "Black, move 1");
    await expect(retry(page)).toHaveCount(0);
    await button(page, "Listen").press("Enter");
    expect(await lastSpeech(page)).toBe(await cue.innerText());
    await expect(page.getByTestId("move-result")).toHaveCount(0);

    await button(page, "Black, move 1").press("Enter");
    await expect(page.getByTestId("move-result")).toContainText("e5");
    await expect(button(page, "Listen")).toBeVisible();
    expect(await lastSpeech(page)).toBe("cancel");
  });
}
