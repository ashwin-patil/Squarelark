import { expect, test, type Page } from "@playwright/test";
import { openPractice } from "../fixtures/navigation";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const square = (page: Page, name: string) => page.getByTestId(`square-${name}`);
const retry = (page: Page) => page.locator(".feedback .feedback-error");

async function openNotation(page: Page, stage: "basics" | "complete" | "records", title: string) {
  await page.goto("/");
  await page.getByTestId("create-profile").click();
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
