import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CaregiverSkills from "../../src/components/CaregiverSkills";
import { VisionLabBoard, VisionLabLobby, VisionLabPlayer } from "../../src/components/VisionLabPlayer";
import { missionById } from "../../src/engine";
import { visionLab, type VisionCard } from "../../src/visionLab";
import {
  beginVisionLab, evaluateVisionLab, visionLabView, visionLabTransition,
} from "../../src/visionLabPlay";
import { explorer, play, returning, visit } from "../fixtures/recall";

const card = (suffix: string) => {
  const found = visionLab.find(candidate => candidate.id === `vision-lab-${suffix}`);
  if (!found) throw new Error(`Missing fixture ${suffix}`);
  return found;
};
const rookCard = card("rebuild-01");
const rook = { type: "rook", color: "white" } as const;
const boardMission = missionById("vision-b4");
const preview = (card: VisionCard, state: ReturnType<typeof beginVisionLab>) => renderToStaticMarkup(createElement(
  VisionLabBoard, { card, boardMission, view: visionLabView(card, state), locked: false, onSquare: () => undefined },
));

describe("SQ-18 AC-02: isolated Vision Lab player", () => {
  it("keeps unseen transfer boards manually available but does not suggest them after a hint or quick correction", () => {
    const pair = card("rebuild-02"), target = card("rebuild-03");
    const start = play(explorer(), rookCard.id);
    const lobby = (state: typeof start, clock = visit) => {
      const profile = state.profiles[0];
      const props = { profile, clock,
        onStart: () => undefined, onBack: () => undefined };
      return renderToStaticMarkup(createElement(VisionLabLobby, props));
    };
    const missed = play(start, pair.id, visit, { outcome: "wrong-answer" });
    const helped = play(start, pair.id, visit, { assistance: "hinted" });
    for (const state of [play(missed, pair.id), helped]) {
      const html = lobby(state);
      expect(html).toContain(`Try next: ${card("change-01").title}`);
      expect(html).toContain(`<strong>${target.title}</strong><span>Try a new board</span>`);
    }
    expect(lobby(play(start, pair.id))).toContain(`Try next: ${target.title}`);
    expect(lobby(helped, returning)).toContain(`Revisit: ${rookCard.title}`);
  });

  it("shows readable caregiver labels for all six Lab concepts", () => {
    const state = ["rebuild", "change", "pattern", "ghost", "defender", "safe"]
      .reduce((current, family) => play(current, `vision-lab-${family}-01`), explorer());
    const html = renderToStaticMarkup(createElement(CaregiverSkills, {
      profile: state.profiles[0], clock: returning, onEvidence: () => undefined, onPractice: () => undefined,
    }));
    for (const label of ["Board memory", "Board scanning", "Pattern matching", "Move prediction", "Finding defenders", "Finding safe squares"]) {
      expect(html).toContain(`<strong>${label}</strong>`);
    }
    expect(html).not.toMatch(/<strong>vision\./);
  });

  it("only reveals and hides the memory board on explicit actions and does not render its answer while hidden", () => {
    const ready = beginVisionLab(rookCard);
    expect(visionLabTransition(rookCard, ready, { type: "hide" })).toBe(ready);
    const readyHtml = preview(rookCard, ready);
    expect(readyHtml).not.toContain('data-square="b2"');
    const observed = visionLabTransition(rookCard, ready, { type: "look" });
    expect(preview(rookCard, observed)).toMatch(/aria-label="b2, [^"]*white rook"/);
    const hidden = visionLabTransition(rookCard, observed, { type: "hide" });
    expect(visionLabTransition(rookCard, hidden, { type: "look" })).toBe(hidden);
    const hiddenHtml = preview(rookCard, hidden);
    expect(hiddenHtml).toMatch(/aria-label="b2, (light|dark) square"/);
    expect(hiddenHtml).not.toMatch(/white rook|highlighted goal|marker placed|answer-arrow/);
    expect(hiddenHtml).toMatch(/data-square="a8"[^>]+tabindex="0"/);
  });

  it("uses only the after-board for a missing piece, including in its accessible square names", () => {
    const task = card("change-03");
    const seen = visionLabTransition(task, beginVisionLab(task), { type: "look" });
    expect(preview(task, seen)).toMatch(/aria-label="b4, [^"]*black bishop"/);
    const after = visionLabTransition(task, seen, { type: "hide" });
    expect(preview(task, after)).toMatch(/aria-label="b4, (light|dark) square"/);
    expect(preview(task, after)).not.toContain("black bishop");
    expect(evaluateVisionLab(task, after)).toBeNull();
  });

  it("does not give away the moved rook answer on the changed board", () => {
    const task = card("change-01");
    const seen = visionLabTransition(task, beginVisionLab(task), { type: "look" });
    expect(preview(task, seen)).toMatch(/aria-label="d2, [^"]*white rook"/);
    const after = visionLabTransition(task, seen, { type: "hide" });
    expect(preview(task, after)).toMatch(/aria-label="d2, (light|dark) square"/);
    expect(preview(task, after)).toMatch(/aria-label="d5, [^"]*white rook"/);
    const choose = (square: string) => evaluateVisionLab(task, visionLabTransition(task, after, { type: "square", square }));
    expect(choose("d5")).toMatchObject({ outcome: "wrong-answer" });
    expect(choose("d2")).toMatchObject({ outcome: "completed", assistance: "independent" });
  });

  it("keeps local edits out of evidence and distinguishes a hint, a shown answer and an independent rebuild", () => {
    const seen = visionLabTransition(rookCard, beginVisionLab(rookCard), { type: "look" });
    const hidden = visionLabTransition(rookCard, seen, { type: "hide" });
    const place = (state: typeof hidden, square = "b2") =>
      visionLabTransition(rookCard, state, { type: "square", square, piece: rook });
    expect(evaluateVisionLab(rookCard, hidden)).toBeNull();
    expect(evaluateVisionLab(rookCard, place(hidden, "a2"))).toEqual({ outcome: "wrong-answer", assistance: "independent" });
    expect(evaluateVisionLab(rookCard, place(hidden))).toEqual({ outcome: "completed", assistance: "independent" });
    const hint = visionLabTransition(rookCard, hidden, { type: "acknowledged-help", mode: "hinted" });
    expect(preview(rookCard, hint)).not.toContain("white rook");
    expect(evaluateVisionLab(rookCard, place(hint))).toEqual({ outcome: "completed", assistance: "hinted" });
    const shown = visionLabTransition(rookCard, hint, { type: "acknowledged-help", mode: "demonstrated" });
    expect(preview(rookCard, shown)).toMatch(/aria-label="b2, [^"]*white rook"/);
    expect(evaluateVisionLab(rookCard, shown)).toBeNull();
    const tryAgain = visionLabTransition(rookCard, shown, { type: "return-to-answer" });
    expect(preview(rookCard, tryAgain)).not.toContain("white rook");
    expect(evaluateVisionLab(rookCard, place(tryAgain))).toEqual({ outcome: "completed", assistance: "demonstrated" });
    const reopened = visionLabTransition(rookCard, beginVisionLab(rookCard, "demonstrated"), { type: "look" });
    expect(preview(rookCard, visionLabTransition(rookCard, reopened, { type: "hide" }))).not.toContain("white rook");
  });

  it("erases a piece, clears old work on replay, and never resets acknowledged help in the same visit", () => {
    const seen = visionLabTransition(rookCard, beginVisionLab(rookCard, "hinted"), { type: "look" });
    const hidden = visionLabTransition(rookCard, seen, { type: "hide" });
    const placed = visionLabTransition(rookCard, hidden, { type: "square", square: "b2", piece: rook });
    const erased = visionLabTransition(rookCard, placed, { type: "square", square: "b2", piece: "erase" });
    expect(evaluateVisionLab(rookCard, erased)).toBeNull();
    const completed = visionLabTransition(rookCard, placed, { type: "completed" });
    const replay = visionLabTransition(rookCard, completed, { type: "replay" });
    expect(replay).toEqual(beginVisionLab(rookCard, "hinted"));
    expect(evaluateVisionLab(rookCard, replay)).toBeNull();
  });

  it("offers the same pattern to visual and text-only readers without naming the correct option", () => {
    const task = card("pattern-03");
    const html = preview(task, beginVisionLab(task));
    expect(html).toContain("white pawn on c3");
    expect(html).toContain("black pawn on f6");
    expect(html).toContain("Choose pattern A");
    expect(html).toContain("Choose pattern B");
    expect(html).toContain("Choose pattern C");
    expect(html).not.toMatch(/correct|highlighted goal|marker placed/i);
    expect(evaluateVisionLab(task, visionLabTransition(task, beginVisionLab(task), { type: "pattern", id: "a" })))
      .toEqual({ outcome: "completed", assistance: "independent" });
  });

  it.each([
    ["pattern-03", "white pawn on c3", "black pawn on f6", "white pawn on f6"],
    ["pattern-04", "black pawn on g6", "white pawn on c4", "black pawn on c4"],
  ] as const)("shows written piece sides for the reference and color-only lookalikes on %s", (suffix, ...cues) => {
    const task = card(suffix);
    const html = preview(task, beginVisionLab(task));
    for (const cue of cues) {
      expect(html).toMatch(new RegExp(`<span (?![^>]*\\b(?:sr-only|aria-hidden)\\b)[^>]*>${cue};`));
    }
  });

  it("only shows a landing or placed defender after an acknowledged solve", () => {
    const ghost = card("ghost-04");
    const wrong = visionLabTransition(ghost, beginVisionLab(ghost), { type: "square", square: "f5" });
    expect(visionLabTransition(ghost, wrong, { type: "completed" })).toBe(wrong);
    const pending = visionLabTransition(ghost, beginVisionLab(ghost), { type: "square", square: "g2" });
    expect(preview(ghost, pending)).toMatch(/aria-label="g2, light square, white rook, highlighted goal, selected"/);
    const solved = visionLabTransition(ghost, pending, { type: "completed" });
    expect(preview(ghost, solved)).toMatch(/aria-label="g2, light square, black knight, highlighted goal, selected"/);
    expect(preview(ghost, solved)).not.toContain("white rook");
    const defender = card("defender-01");
    const offered = visionLabTransition(defender, beginVisionLab(defender), { type: "square", square: "c3" });
    expect(preview(defender, offered)).toMatch(/aria-label="c3, [^"]*highlighted goal, selected"/);
    const placed = visionLabTransition(defender, offered, { type: "completed" });
    expect(preview(defender, placed)).toMatch(/aria-label="c3, [^"]*white rook, highlighted goal, selected"/);
  });

  it("shows a pause message instead of mounting a board or listening controls", () => {
    const html = renderToStaticMarkup(createElement(VisionLabPlayer, {
      attemptKey: "explorer-visit", card: rookCard, boardMission, paused: true,
      onBack: () => undefined, onNext: () => undefined,
      onHelp: async () => true, onRecord: async () => ({ awards: null }), onPrizeViewed: async () => true,
    }));
    expect(html).toContain("Play is paused");
    expect(html).not.toMatch(/data-square=|Look at the board|Listen/);
  });
});
