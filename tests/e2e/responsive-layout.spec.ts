import { writeFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { beginPractice, createProfile, emptyState, type LearningState } from "../../src/learning";
import { openPractice } from "../fixtures/navigation";
import { seedProgress } from "../fixtures/progress";
import { explorer, play, visit } from "../fixtures/recall";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
// Minimum playable edge, excluding the frame, in CSS pixels.
const views = [[360, 800, 320], [768, 1024, 630], [1024, 768, 580], [1180, 820, 630], [1440, 900, 680]];

async function load(page: Page, state: LearningState) {
  if (page.url() === "about:blank") {
    await page.goto("/");
    await expect(page.getByTestId("create-profile")).toBeVisible();
  }
  await page.evaluate(seedProgress, state);
  await page.reload();
}

async function capture(target: Page | Locator, name: string, measurements: object) {
  const path = test.info().outputPath(name);
  await target.screenshot({ path: `${path}.png`, scale: "css", animations: "disabled" });
  await writeFile(`${path}.json`, JSON.stringify(measurements, null, 2));
}

function measure(items: Element[]) {
  return items.map(item => {
    const { top, bottom, left, right, height, width } = item.getBoundingClientRect();
    return { text: item.textContent?.trim(), bounds: { top, bottom, left, right, height, width } };
  });
}

async function checkTargets(targets: Locator, width: number) {
  const boxes = await targets.evaluateAll(measure);
  expect(boxes.length).toBeGreaterThan(0);
  for (const { bounds, text } of boxes) {
    expect.soft(Math.min(bounds.height, bounds.width), text).toBeGreaterThanOrEqual(44);
    expect(bounds.left, text).toBeGreaterThanOrEqual(0);
    expect(bounds.right, text).toBeLessThanOrEqual(width);
  }
}

for (const [width, height, minEdge] of views) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: "reduce" });

    test("116 AC-01: Practice destinations, selectors and captions", async ({ page }) => {
      await load(page, explorer());
      await button(page, "Practice").tap();
      const destinations = page.getByRole("group", { name: "Practice destinations" });
      const picker = page.getByRole("region", { name: "Practice Playground" });
      const select = page.getByLabel("Practice by");
      await checkTargets(destinations.getByRole("button"), width);
      for (const kind of ["suggested", "skill"]) {
        if (kind === "skill") {
          await select.selectOption(kind);
          await page.getByLabel("Pick a skill").selectOption({ label: "Meet the pawn" });
        }
        await destinations.evaluate(el => el.scrollIntoView({ block: "start" }));
        const nav = await destinations.boundingBox();
        const panel = await picker.boundingBox();
        const controls = await picker.locator("select, button, p").evaluateAll(measure);
        await capture(page, `practice-${kind}`, { nav, panel, controls });
        expect(nav!.height).toBeGreaterThan(88);
        expect.soft(panel!.y - nav!.y - nav!.height).toBeGreaterThanOrEqual(16);
        await checkTargets(picker.locator("select, button"), width);
        const [quick, big, back] = await picker.getByRole("button").evaluateAll(measure);
        if (width >= 768) {
          expect.soft(big.bounds.top).toBe(quick.bounds.top);
          expect.soft(back.bounds.top).toBe(quick.bounds.top);
        }
        const description = kind === "skill" ? /^1 activity$/ : /activities · about \d+ minutes/;
        const captions = controls.filter(row => row.text && description.test(row.text));
        expect(captions).toHaveLength(2);
        for (const [index, action] of [quick, big].entries()) {
          await expect.soft(picker.getByRole("button").nth(index)).toHaveAccessibleDescription(description);
          const caption = captions[index].bounds;
          expect.soft(caption.top).toBeGreaterThan(action.bounds.bottom);
          expect(caption.left).toBeCloseTo(action.bounds.left, 0);
          if (width === 360) expect(caption.bottom).toBeLessThan((index ? back : big).bounds.top);
        }
      }
      await button(page, "Play: Mini Chess League").focus();
      await page.keyboard.press("Tab");
      await expect(select).toBeFocused();
      await expect(select).toHaveCSS("outline-style", "solid");
    });

    test("116 AC-02: skill progress groups actions and disclosures", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
      const empty = createProfile(emptyState(), "EvergreenMeadowExplorer", "owl");
      const evidence = play(play(empty, "masters-02", visit, { mastersMove: "d4e5" }),
        "move-knight-02", visit, { outcome: "bad-trace" });
      for (const state of [empty, evidence]) {
        await load(page, state);
        await button(page, "Grown-ups").tap();
        await page.getByLabel("What is 3 plus 4?").fill("7");
        await button(page, "Open grown-up settings").tap();
        const skills = page.getByRole("region", { name: /Skill progress for/ });
        const summary = skills.locator("summary").filter({ hasText: "Saving a piece:" });
        for (const mode of ["closed", "open"]) {
          if (mode === "open") {
            await summary.press("Enter");
            await expect(summary).toBeFocused();
            const open = skills.locator("details[open]");
            await expect(open.getByText(state === empty ? /Not enough recent evidence/ : /A close call/)).toBeVisible();
          }
          const rows = await skills.locator("h3, summary, button:visible").evaluateAll(measure);
          await capture(skills, `skills-${state === empty ? "empty" : "evidence"}-${mode}`, rows);
          await checkTargets(skills.locator("summary, button:visible"), width);
          const gaps = await skills.locator(":scope > h3, :scope > details").evaluateAll(items =>
            items.map(item => item.getBoundingClientRect().top - item.previousElementSibling!.getBoundingClientRect().bottom));
          expect(gaps.length).toBeGreaterThanOrEqual(7);
          expect.soft(Math.min(...gaps)).toBeGreaterThanOrEqual(8);
          expect(await skills.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        }
      }
    });

    for (const [name, lesson] of [["trace", "move-pawn-01"], ["puzzle", "knight-01"], ["league", ""], ["game", ""]]) {
      test(`116 AC-03: ${name} board and controls on entry`, async ({ page }) => {
        const state = explorer();
        if (lesson) {
          await load(page, beginPractice(state, state.activeId!, [lesson]));
          await button(page, "Practice").tap();
          await button(page, "Start activity").tap();
        } else {
          await load(page, state);
          await openPractice(page, "Play: Mini Chess League", "tap");
          if (name === "league") await page.getByRole("button", { name: /Royal escorts/ }).tap();
          else {
            await page.getByRole("button", { name: /^8\. / }).tap();
            await button(page, "White").tap();
            await button(page, "Start game").tap();
          }
        }
        await expect(page.locator(".board")).toBeVisible();
        await expect(page.locator(".board-activity h1")).toBeFocused();
        const [frame, board] = await page.locator(".board-frame, .board").evaluateAll(measure);
        const hits = await page.locator(".board .square").evaluateAll(cells => {
          const missed = cells.filter(cell => {
            const { x, y, width, height } = cell.getBoundingClientRect();
            return Math.abs(width - height) > 1 || !cell.contains(document.elementFromPoint(x + width / 2, y + height / 2));
          });
          return { scrollY, cells: cells.length, missed: missed.length };
        });
        const controls = await page.locator(".board-activity").locator(
          "button:not(.square):visible, .instruction, [role=status]:visible, .coach-panel > strong, .board-help, .coach-panel > #board-help",
        ).evaluateAll(measure);
        await capture(page, name, { ...hits, frame: frame.bounds, board: board.bounds, controls });
        expect(board.bounds.width).toBeGreaterThanOrEqual(minEdge);
        expect(board.bounds.height).toBeCloseTo(board.bounds.width, 0);
        expect(hits.cells).toBe(64);
        expect(hits.missed).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        for (const { text, bounds: box } of [...controls, { text: "frame", bounds: frame.bounds }]) {
          expect(box.top, text).toBeGreaterThanOrEqual(0);
          expect(box.bottom, text).toBeLessThanOrEqual(height);
          expect(box.left, text).toBeGreaterThanOrEqual(0);
          expect(box.right, text).toBeLessThanOrEqual(width);
        }
        const actions = lesson ? ["Back to Practice Playground", name === "trace" ? "Check path" : "Get a hint"]
          : name === "league" ? ["Leave board", "Restart"] : ["Pause", "Done"];
        for (const action of [...actions, "Listen"]) await expect(button(page, action)).toBeInViewport({ ratio: 1 });
        if (lesson) await expect(page.locator(".coach-head .instruction")).toBeInViewport({ ratio: 1 });
        if (name === "league") {
          for (const square of ["h3", "h2", "c6", "b7", "h2", "h1"]) await page.getByTestId(`square-${square}`).tap();
          await expect(button(page, "Queen")).toBeFocused();
          const promotion = page.getByRole("group", { name: "Choose promotion" });
          if (width >= 768) await expect(promotion).toBeInViewport({ ratio: 1 });
          await capture(page, "promotion", await promotion.getByRole("button").evaluateAll(measure));
          await button(page, "Knight").press("Enter");
          await expect(page.getByRole("heading", { name: "Black promoted a pawn!" })).toBeFocused();
          for (const action of ["Replay", "Next stage", "Done for now"]) {
            await expect(button(page, action)).toBeInViewport({ ratio: 1 });
          }
        }
      });
    }
  });
}
