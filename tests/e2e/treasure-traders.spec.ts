import { expect, test, type Page } from "@playwright/test";
import { beginPractice, createProfile, emptyState, type LearningState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { readProgress, seedProgress } from "../fixtures/progress";

test.use({ reducedMotion: "reduce", timezoneId: "UTC" });

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const board = (page: Page) => page.getByRole("img", { name: /facing board:/ });
const card = (page: Page, title: string) => page.getByRole("region", { name: "Activities in Treasure Traders" })
  .getByRole("button", { name: new RegExp(`^${title} `) });

async function createExplorer(page: Page) {
  await page.goto("/");
  await page.getByRole("textbox").fill("Treasure scout");
  await page.getByTestId("create-profile").tap();
  await expect(heading(page, "Your next stop")).toBeVisible();
}

async function openCard(page: Page, title: string) {
  await openPractice(page, "Explore worlds", "tap");
  await page.getByRole("group", { name: "Worlds" }).getByRole("button", { name: /Treasure Traders/ }).tap();
  await card(page, title).tap();
  await expect(heading(page, title)).toBeFocused();
}

test("SQ-19 AC-02: reveal a legal reply before judging and retry with retained assistance", async ({ page }) => {
  await createExplorer(page);
  const title = "Poisoned Cookie: two replies";
  await openCard(page, title);
  const before = (await page.evaluate(readProgress)).profiles[0];
  await button(page, /Predict capture: White queen on d2 takes the rook on d5/).tap();
  await expect(heading(page, "Your prediction")).toBeFocused();
  await expect(board(page)).toHaveAccessibleName(/d2 white queen/);
  await expect(page.getByText("White queen on d2 takes the rook on d5.", { exact: true })).toBeVisible();
  await expect(board(page).locator("[data-highlight] small")).toHaveText(["d5", "d2"]);
  await expect(button(page, /^Show reply:/)).toHaveCount(0);
  await button(page, "Back to Treasure Traders").tap();
  await expect(card(page, title)).not.toContainText("Revisit");
  await page.reload();
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(before);
  await openCard(page, title);
  await button(page, /Predict capture: White queen on d2 takes the pawn on a2/).tap();
  await expect(heading(page, "Your prediction")).toBeFocused();
  await button(page, "Back to Treasure Traders").tap();
  await page.reload();
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(before);
  await openCard(page, title);
  await button(page, /Predict capture: White queen on d2 takes the pawn on a2/).tap();
  await expect(heading(page, "Your prediction")).toBeFocused();
  await expect(board(page)).toHaveAccessibleName(/d2 white queen/);
  await expect(button(page, "Back to the starting board")).toHaveCount(0);
  await expect(button(page, "Show me the answer")).toHaveCount(0);
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(before);
  await button(page, "See what happens").tap();
  await expect(board(page)).toHaveAccessibleName(/a2 white queen/);
  const [afterReveal] = (await page.evaluate(readProgress)).profiles;
  expect(afterReveal.history.at(-1)).toMatchObject({ diagnostic: "wrong-answer", assistance: "independent" });
  expect(afterReveal.pendingHelp["treasure-poison-queen"]).toBe("hinted");
  await button(page, "Finish exchange").tap();
  await expect(heading(page, "Try again")).toBeFocused();
  await button(page, "Try another answer").press("Enter");
  await expect(heading(page, title)).toBeFocused();

  await page.reload();
  await openCard(page, title);
  await expect(page.getByText("Check both black pawns before judging the queen's capture.")).toBeVisible();
  await button(page, "Show me the answer").tap();
  const shown = button(page, /Predict capture: White queen on d2 takes the rook on d5/);
  await expect(shown).toContainText("Try this one");
  await shown.press("Enter");
  await button(page, "See what happens").press("Enter");
  await expect(board(page)).toHaveAccessibleName(/d5 white queen/);
  await expect(button(page, "Finish exchange")).toHaveCount(0);
  await button(page, "Show reply: c6 to d5").press("Enter");
  await expect(heading(page, "Black pawn on c6 takes the queen on d5.")).toBeFocused();
  await expect(board(page)).toHaveAccessibleName(/d5 black pawn/);
  await button(page, "Show reply: e6 to d5").tap();
  await expect(board(page)).toHaveAccessibleName(/c6 black pawn/);
  await expect(page.getByText("White took a rook. Black took a queen back.")).toBeVisible();
  await button(page, "Finish exchange").press("Enter");
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history.filter(event => event.activityId === "treasure-poison-queen")
    .map(event => [event.diagnostic, event.assistance])).toEqual([["wrong-answer", "independent"], ["solved", "demonstrated"]]);
});

for (const [orientation, title] of [
  ["White", "Free Cookie: roadblock"],
  ["Black", "Free Cookie: the other side"],
]) {
  test(`SQ-19 AC-02: ${orientation}-facing board coordinates have readable contrast`, async ({ page }) => {
    await createExplorer(page);
    await openCard(page, title);
    const labels = page.getByRole("img", { name: new RegExp(`^${orientation}-facing board:`) }).locator(".rank, .file");
    await expect(labels).toHaveCount(16);
    const paints = await labels.evaluateAll(elements => elements.map(element => {
      const style = getComputedStyle(element);
      return {
        label: element.textContent,
        color: style.color,
        background: getComputedStyle(element.parentElement!).backgroundColor,
      };
    }));
    const luminance = (color: string) => {
      const [r, g, b] = color.match(/\d+/g)!.slice(0, 3).map(Number).map(value => value / 255)
        .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return r * 0.2126 + g * 0.7152 + b * 0.0722;
    };
    expect(new Set(paints.map(({ background }) => background)).size).toBe(2);
    for (const { label, color, background } of paints) {
      const [dark, light] = [luminance(color), luminance(background)].sort((a, b) => a - b);
      expect((light + 0.05) / (dark + 0.05), `${label}: ${color} against ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test("SQ-19 AC-03: the rook hint describes the pile without relying on its layout", async ({ page }) => {
  await createExplorer(page);
  await openCard(page, "The tower's pile");
  await button(page, "Give me a hint").tap();
  await expect(page.getByText("Look for the pile with five tokens.", { exact: true })).toBeVisible();
  await button(page, "5 tokens").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  await expect(page.getByRole("list", { name: "New explorer rewards" })).toContainText("+5 Lark Stars");
  await button(page, "Reveal daily sticker").tap();
  await button(page, "Close sticker").tap();
  await expect(page.getByText("In your sticker book")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].viewedPrizeIds).toHaveLength(1);
});

test("SQ-19 AC-02: token outlines survive forced colors and Listen reads the current result", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.addInitScript(() => {
    Object.defineProperties(window, {
      lastTreasureSpeech: { value: "", writable: true },
      SpeechSynthesisUtterance: { value: class { constructor(public text: string) {} } },
      speechSynthesis: { value: {
        getVoices: () => [{ lang: "en-US", localService: true }],
        speak: (utterance: SpeechSynthesisUtterance) => Reflect.set(window, "lastTreasureSpeech", utterance.text),
        cancel: () => undefined,
      } },
    });
  });
  await createExplorer(page);
  await openCard(page, "The tower's pile");
  if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
    await expect(button(page, "5 tokens").locator('[aria-hidden="true"]').first()).toHaveCSS("border-top-style", "solid");
  }
  const spoken = () => page.evaluate(() => Reflect.get(window, "lastTreasureSpeech") as string);
  await button(page, "3 tokens").tap();
  await expect(heading(page, "Try again")).toBeFocused();
  await button(page, "Listen").tap();
  expect(await spoken()).toContain("Try again. Take another look at the token piles.");
  await button(page, "Try another answer").tap();
  await button(page, "5 tokens").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  await button(page, "Listen").tap();
  expect(await spoken()).toContain("Treasure explored!");
  expect(await spoken()).toContain("New daily sticker");
});

async function failNextAnswerSave(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value: LearningState) {
      IDBObjectStore.prototype.put = put;
      document.body.dataset.failedId = value.profiles[0].history.at(-1)!.id;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
}

test("SQ-19 AC-02: a midnight exchange earns rewards on Finish, not prediction or retry day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-03-01T23:59:00Z"));
  await createExplorer(page);
  await openCard(page, "The tower's pile");
  await button(page, "5 tokens").tap();
  await expect(button(page, "Reveal daily sticker")).toBeVisible();
  await button(page, "Continue").tap();
  await card(page, "Free Cookie: pick either").tap();
  await button(page, /Predict capture: White rook on a2 takes the pawn on a5/).tap();
  await button(page, "See what happens").tap();
  const finish = "2028-03-02T00:01:00.000Z";
  await page.clock.setFixedTime(new Date(finish));
  await failNextAnswerSave(page);
  await button(page, "Finish exchange").tap();
  await expect(page.getByText("Your last answer has not been saved.")).toBeVisible();
  const id = await page.locator("body").getAttribute("data-failed-id");
  await page.clock.setFixedTime(new Date("2028-03-03T00:01:00Z"));
  await button(page, "Retry saving this answer").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [profile] = (await page.evaluate(readProgress)).profiles;
  expect(profile.history).toHaveLength(2);
  expect(profile.history[1]).toMatchObject({ id, timestamp: finish, localDate: "2028-03-02", activityId: "treasure-free-choices" });
  await expect(button(page, "Reveal daily sticker")).toBeVisible();
  await button(page, "Reveal daily sticker").tap();
  await expect(page.locator("time")).toHaveAttribute("datetime", "2028-03-02");
});

test("SQ-19 AC-02: an interrupted prediction does not advance Practice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("create-profile")).toBeVisible();
  const state = createProfile(emptyState(), "Scout", "owl");
  await page.evaluate(seedProgress, beginPractice(state, state.activeId!, ["treasure-poison-queen"]));
  await page.reload();
  await button(page, "Practice").tap();
  const [before] = (await page.evaluate(readProgress)).profiles;
  await button(page, "Start activity").tap();
  await button(page, /Predict capture: White queen on d2 takes the rook on d5/).tap();
  await expect(heading(page, "Your prediction")).toBeFocused();
  await button(page, "See what happens").tap();
  await expect(board(page)).toHaveAccessibleName(/d5 white queen/);
  await expect(button(page, "Finish exchange")).toHaveCount(0);
  await button(page, "Back to Practice Playground").tap();
  await expect(page.getByText("0 of 1 activity complete")).toBeVisible();
  await page.reload();
  await button(page, "Practice").tap();
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(before);
  await button(page, "Start activity").tap();
  await button(page, /Predict capture: White queen on d2 takes the rook on d5/).tap();
  await button(page, "See what happens").tap();
  await button(page, "Show reply: e6 to d5").tap();
  await expect(page.getByText("White took a rook. Black took a queen back.")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].practice).toEqual(before.practice);
  await failNextAnswerSave(page);
  await button(page, "Finish exchange").tap();
  await expect(page.getByText("Your last answer has not been saved.")).toBeVisible();
  const failedId = await page.locator("body").getAttribute("data-failed-id");
  expect((await page.evaluate(readProgress)).profiles[0]).toEqual(before);
  await button(page, "Retry saving this answer").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [after] = (await page.evaluate(readProgress)).profiles;
  expect(after.history).toMatchObject([{ id: failedId, activityId: "treasure-poison-queen", diagnostic: "solved", assistance: "independent" }]);
  expect(after.practice?.completedEventIds).toEqual([after.history[0].id]);
});

test("SQ-19 AC-02: compare the material after a reply before recording a deal verdict", async ({ page }) => {
  await createExplorer(page);
  await openCard(page, "Good Deal or Bad Deal: small for big");
  await button(page, /Play capture: White pawn on c4 takes the rook on d5/).tap();
  await expect(button(page, "Gain material")).toHaveCount(0);
  await button(page, "Show reply: e6 to d5").tap();
  await expect(page.getByText("White took a rook. Black took a pawn back.")).toBeVisible();
  expect((await page.evaluate(readProgress)).profiles[0].history).toHaveLength(0);
  await button(page, "Gain material").press("Enter");
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  expect((await page.evaluate(readProgress)).profiles[0].history.at(-1)).toMatchObject({
    activityId: "treasure-deal-pawn", diagnostic: "solved", assistance: "independent",
  });
});

test("SQ-19 AC-02: either free capture works offline and replay does not add Stars", async ({ page, context }) => {
  await createExplorer(page);
  await expect(page.getByTestId("offline-status")).toHaveText("Ready for offline play on this device.", { timeout: 30_000 });
  await page.evaluate(() => new Promise<void>(resolve => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  }));
  await context.setOffline(true);
  await page.reload();
  const title = "Free Cookie: pick either";
  await openCard(page, title);
  await button(page, /Predict capture: White rook on a2 takes the pawn on a5/).tap();
  await button(page, "See what happens").tap();
  await expect(page.getByText("No legal move takes that piece back on this square.")).toBeVisible();
  await button(page, "Finish exchange").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [first] = (await page.evaluate(readProgress)).profiles;
  expect(first.stars.awards.filter(award => award.subject === "treasure-free-choices@1").map(award => award.reason))
    .toEqual(["completion", "independent"]);
  await button(page, "Continue").tap();
  await expect(card(page, title)).toContainText("Revisit");
  await card(page, title).tap();
  await button(page, /Predict capture: White knight on f3 takes the pawn on e5/).tap();
  await button(page, "See what happens").tap();
  await button(page, "Finish exchange").tap();
  await expect(heading(page, "Treasure explored!")).toBeFocused();
  const [replay] = (await page.evaluate(readProgress)).profiles;
  expect(replay.history.filter(event => event.activityId === "treasure-free-choices")
    .map(event => [event.diagnostic, event.assistance])).toEqual([["solved", "independent"], ["solved", "independent"]]);
  expect(replay.stars.awards).toEqual(first.stars.awards);
  expect(replay.journey).toEqual(first.journey);
});
