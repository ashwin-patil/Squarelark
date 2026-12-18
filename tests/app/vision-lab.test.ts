import { describe, expect, it } from "vitest";
import type { Piece } from "../../src/movementGeometry";
import {
  matchesVisionAnswer, validateVisionPack, visionAnswers, visionBoard, visionLab,
  type VisionCard,
} from "../../src/visionLab";

const piece = (type: Piece["type"], color: Piece["color"], square: string): Piece => ({ type, color, square });
const white = (type: Piece["type"], square: string) => piece(type, "white", square);
const black = (type: Piece["type"], square: string) => piece(type, "black", square);
const base = {
  id: "vision-lab-fixture-01", title: "Test a different board", instruction: "Pick an answer.",
  hint: "Look again.", orientation: "white", stage: "transfer",
} as const;
const rebuild = {
  ...base, kind: "rebuild", board: [white("knight", "f7"), black("bishop", "b3")],
} satisfies VisionCard;
const change = {
  ...base, kind: "change", board: [white("rook", "c3"), white("rook", "f3"), black("pawn", "c6")],
  change: "moved", after: [black("pawn", "c6"), white("rook", "f3"), white("rook", "c5")],
} satisfies VisionCard;
const pattern = {
  ...base, kind: "pattern", board: [white("pawn", "c3"), white("rook", "d4"), black("knight", "e5")],
  transform: "turn-and-swap",
  choices: [
    { id: "a", board: [black("rook", "f5"), white("knight", "e4"), black("pawn", "g6")] },
    { id: "b", board: [black("pawn", "e4"), black("rook", "f5"), white("knight", "g6")] },
    { id: "c", board: [white("rook", "f5"), black("knight", "e4"), white("pawn", "g6")] },
  ],
} satisfies VisionCard;
const ghost = {
  ...base, kind: "ghost", orientation: "black", board: [black("pawn", "f7"), black("rook", "f6"), white("knight", "e6")],
  actor: "f7", choices: ["e6", "f5", "f6", "g6", "g8"],
} satisfies VisionCard;
const defender = {
  ...base, kind: "defender", board: [black("rook", "f2"), white("knight", "f6")],
  target: "f6", missing: { type: "pawn", color: "white" }, choices: ["e5", "f5", "g5", "e7"],
} satisfies VisionCard;
const safe = {
  ...base, kind: "safe", board: [white("bishop", "c3"), black("rook", "a5"), black("pawn", "e5")],
  actor: "c3", choices: ["a5", "d4", "e5", "f6", "b2"],
} satisfies VisionCard;

describe("SQ-18 AC-01: isolated Vision Lab", () => {
  it.each([
    ["vision-lab-rebuild-03", /behind|file/i],
    ["vision-lab-rebuild-04", /shared row|bishop|queen/i],
    ["vision-lab-change-03", /gap|row|bishop/i],
    ["vision-lab-safe-01", /leave|row|b2/i],
  ] as const)("keeps the gated spatial clue out of the always-visible title for %s", (id, clue) => {
    expect(visionLab.find(card => card.id === id)?.title).toEqual(expect.any(String));
    expect(visionLab.find(card => card.id === id)?.title).not.toMatch(clue);
  });

  it("recalls the exact piece, side and square without requiring placement order", () => {
    expect(visionBoard(rebuild, "observe")).toEqual(rebuild.board);
    expect(visionBoard(rebuild, "answer")).toEqual([]);
    expect(matchesVisionAnswer(rebuild, { kind: "placement", pieces: [black("bishop", "b3"), white("knight", "f7")] })).toBe(true);
    for (const pieces of [
      [white("knight", "f7")],
      [white("bishop", "b3"), white("knight", "f7")],
      [black("bishop", "f7"), white("knight", "b3")],
      [black("bishop", "b3"), white("knight", "b3")],
      [...rebuild.board, white("rook", "e2")],
    ]) {
      expect(matchesVisionAnswer(rebuild, { kind: "placement", pieces })).toBe(false);
    }
  });

  it("finds exactly one changed piece among lookalikes, or where a piece went missing", () => {
    expect(visionBoard(change, "observe")).toEqual(change.board);
    expect(visionBoard(change, "answer")).toEqual(change.after);
    expect(visionAnswers(change)).toEqual([{ kind: "square", value: "c3" }]);
    expect(matchesVisionAnswer(change, { kind: "square", value: "c5" })).toBe(false);
    expect(matchesVisionAnswer(change, { kind: "square", value: "f3" })).toBe(false);
    const missing: VisionCard = { ...change, change: "missing", after: [white("rook", "c3"), black("pawn", "c6")] };
    expect(visionAnswers(missing)).toEqual([{ kind: "square", value: "f3" }]);
    for (const after of [
      [...change.board].reverse(),
      [white("rook", "c5"), white("rook", "f5"), black("pawn", "c6")],
      [black("rook", "c5"), white("rook", "f3"), black("pawn", "c6")],
      [white("rook", "c3"), white("rook", "f3"), black("pawn", "c7")],
    ]) {
      // The pawn would move backward as Black; an impossible relocation isn't an authored move.
      expect(() => validateVisionPack([{ ...change, after }])).toThrow(/change/i);
    }
  });

  it("transfers a relation after a half-turn only when pawn direction turns with it", () => {
    expect(visionAnswers(pattern)).toEqual([{ kind: "pattern", value: "a" }]);
    expect(visionAnswers({ ...pattern, orientation: "black" })).toEqual(visionAnswers(pattern));
    expect(matchesVisionAnswer(pattern, { kind: "pattern", value: "b" })).toBe(false);
    expect(matchesVisionAnswer(pattern, { kind: "pattern", value: "c" })).toBe(false);

    const translation: VisionCard = {
      ...pattern, transform: "slide",
      choices: [
        { id: "a", board: [black("knight", "f6"), white("pawn", "d4"), white("rook", "e5")] },
        { id: "b", board: [black("knight", "f4"), white("pawn", "d6"), white("rook", "e5")] },
      ],
    };
    expect(visionAnswers(translation)).toEqual([{ kind: "pattern", value: "a" }]);
  });

  it("predicts moves on unfamiliar boards using direction, paths and landing occupancy", () => {
    expect(visionAnswers(ghost)).toEqual([{ kind: "square", value: "e6" }]);
    const knight: VisionCard = {
      ...ghost, board: [white("knight", "e2"), white("pawn", "f4"), black("rook", "g3")],
      actor: "e2", choices: ["g3", "f4", "e4", "d4"],
    };
    expect(visionAnswers(knight)).toEqual([{ kind: "square", value: "g3" }, { kind: "square", value: "d4" }]);
  });

  it("finds either equivalent defender but not a forward-moving or backward pawn", () => {
    expect(visionAnswers(defender)).toEqual([{ kind: "square", value: "e5" }, { kind: "square", value: "g5" }]);
    const transfer: VisionCard = {
      ...defender, orientation: "black", board: [white("bishop", "h2"), black("rook", "e5")],
      target: "e5", missing: { type: "pawn", color: "black" }, choices: ["d6", "e6", "f6", "f4"],
    };
    expect(visionAnswers(transfer)).toEqual([{ kind: "square", value: "d6" }, { kind: "square", value: "f6" }]);
    expect(() => validateVisionPack([{ ...defender, board: [...defender.board, black("pawn", "f4")] }])).toThrow(/threat/i);
  });

  it("scans attacks after moving, including capture, a pawn diagonal and a blocked ray", () => {
    expect(visionAnswers(safe)).toEqual([{ kind: "square", value: "a5" }, { kind: "square", value: "b2" }]);
    const rook: VisionCard = {
      ...safe, board: [white("rook", "d4"), black("rook", "h4"), black("pawn", "e5")],
      actor: "d4", choices: ["d5", "d6", "d4", "b4", "h4"],
    };
    expect(visionAnswers(rook)).toEqual([{ kind: "square", value: "d5" }, { kind: "square", value: "d6" }, { kind: "square", value: "h4" }]);
    expect(matchesVisionAnswer(rook, { kind: "square", value: "b4" })).toBe(false);
  });

  it("rejects malformed or ambiguous authored choices instead of accepting them as distractors", () => {
    expect(() => validateVisionPack([{ ...ghost, board: [...ghost.board.slice(0, 2), white("bishop", "f7")] }])).toThrow(/occupancy/i);
    expect(() => validateVisionPack([{ ...ghost, choices: ["e6", "e6", "f5"] }])).toThrow(/duplicate choice/i);
    expect(() => validateVisionPack([{ ...ghost, choices: ["e6", "i6"] }])).toThrow(/choices/i);
    expect(() => validateVisionPack([{ ...ghost, actor: "h7" }])).toThrow(/actor/i);
    expect(() => validateVisionPack([{ ...ghost, choices: ["f5", "g8"] }])).toThrow(/no answer/i);
    expect(() => validateVisionPack([{ ...defender, choices: ["e5", "f6"] }])).toThrow(/occupied/i);
    const [a, b, c] = pattern.choices;
    expect(() => validateVisionPack([{ ...pattern, choices: [a, { ...b, id: "a" }, c] }])).toThrow(/duplicate choice/i);
    expect(() => validateVisionPack([{ ...pattern, choices: [a, { ...b, board: a.board.toReversed() }, c] }])).toThrow(/duplicate pattern board/i);
    expect(() => validateVisionPack([{ ...pattern, choices: [a, { ...b, board: [black("pawn", "f6"), black("rook", "e5"), white("knight", "d4")] }, c] }])).toThrow(/exactly one twin/i);
    expect(() => validateVisionPack([{ ...pattern, choices: [a, { ...b, board: b.board.slice(1) }, c] }])).toThrow(/piece count/i);
  });

  it("grades all authored cards against independent answers", () => {
    const expected = {
      "vision-lab-rebuild-01": ["white rook b2"],
      "vision-lab-rebuild-02": ["white bishop c3", "black knight e5"],
      "vision-lab-rebuild-03": ["black pawn e5", "black rook e6", "white knight c4"],
      "vision-lab-rebuild-04": ["white king f3", "black bishop d5", "white queen f5"],
      "vision-lab-change-01": ["d2"],
      "vision-lab-change-02": ["e3"],
      "vision-lab-change-03": ["b4"],
      "vision-lab-change-04": ["f6"],
      "vision-lab-pattern-01": ["b"],
      "vision-lab-pattern-02": ["c"],
      "vision-lab-pattern-03": ["a"],
      "vision-lab-pattern-04": ["b"],
      "vision-lab-ghost-01": ["e5"],
      "vision-lab-ghost-02": ["g4"],
      "vision-lab-ghost-03": ["c3"],
      "vision-lab-ghost-04": ["g2"],
      "vision-lab-defender-01": ["c3"],
      "vision-lab-defender-02": ["e4", "g4"],
      "vision-lab-defender-03": ["b6", "d6"],
      "vision-lab-defender-04": ["e7"],
      "vision-lab-safe-01": ["b2"],
      "vision-lab-safe-02": ["e5", "b2"],
      "vision-lab-safe-03": ["d5"],
      "vision-lab-safe-04": ["b4", "e3"],
    };
    const actual = Object.fromEntries(visionLab.map(card => [card.id, visionAnswers(card).flatMap(answer =>
      answer.kind === "placement" ? answer.pieces.map(p => `${p.color} ${p.type} ${p.square}`) : [answer.value])]));
    expect(visionLab).toHaveLength(Object.keys(expected).length);
    expect(actual).toEqual(expected);
  });
});
