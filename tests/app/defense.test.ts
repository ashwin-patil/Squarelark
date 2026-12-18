import { describe, expect, it } from "vitest";
import { defenseAnswers, defenseResult, validateDefensePack } from "../../src/defense";
import { legalPosition } from "../../src/legalPosition";
import { curriculum } from "../../src/curriculumMap";
import { dailyCatalog, defenseMissions, missionById, missionSkills, worldDefinitionFor } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { exportBackup, importBackup, retainHelp } from "../../src/learning";
import { recallFor } from "../../src/recall";
import { explorer, play, returning } from "../fixtures/recall";

const line = "R3r3/8/6k1/8/8/2B5/8/4K3 w - - 0 1";
const jump = "7k/8/8/8/8/5n2/4B3/4K3 w - - 0 1";
const both = "4r2k/8/8/8/1b6/8/8/R3K3 w - - 0 1";
const mate = "8/8/8/8/8/5k2/6q1/7K w - - 0 1";

describe("SQ-20 AC-01: full positions, not simplified movement", () => {
  it.each([
    [line, ["a8e8", "c3e5", "e1d1", "e1d2", "e1f1", "e1f2"]],
    [jump, ["e1d1", "e1f1", "e1f2", "e2f3"]],
    [both, ["e1d1", "e1f1", "e1f2"]],
    [mate, ["none"]],
    ["8/8/8/8/8/4k3/8/4K2r w - - 0 1", ["none"]],
  ] as const)("accepts exactly the escapes from %s", (fen, expected) => {
    const board = { goal: "escape", fen } as const;
    expect(defenseAnswers(board).sort()).toEqual(expected);
    for (const answer of expected) expect(defenseResult(board, answer).outcome).toBe("completed");
  });

  it("does not let a defender leave check, block a jump, touch kings or capture a king", () => {
    const escape = (fen: string, choice: string) => defenseResult({ goal: "escape", fen }, choice);
    expect(escape(line, "c3d2")).toMatchObject({ outcome: "illegal-move", text: expect.stringMatching(/still in check/) });
    expect(escape(jump, "e2d3").text).toMatch(/knight jumps/i);
    expect(escape(both, "a1a2").text).toMatch(/two checks/i);
    expect(escape(line, "none").outcome).toBe("wrong-answer");
    expect(escape(mate, "h1g2").outcome).toBe("illegal-move");
    expect(escape(line, "a8g6").text).toMatch(/never capture/i);
    expect(() => legalPosition("8/8/8/8/8/8/4k3/4K3 w - - 0 1")).toThrow(/check/);
    expect(() => legalPosition("4k3/8/8/8/8/8/8/4R2K w - - 0 1")).toThrow(/check/);
  });

  it("requires a real recapture, not a pinned rook pointing at its friend", () => {
    const board = { goal: "guard", target: "c2", fen: "2r1r2k/8/8/8/8/8/2N1R3/R3K3 w - - 0 1" } as const;
    expect(defenseResult(board, "e2d2").outcome).toBe("illegal-move");
    expect(defenseResult(board, "a1a3").outcome).toBe("wrong-answer");
    // Stepping off the e-file also frees the pinned rook to take back.
    expect(defenseAnswers(board).sort()).toEqual(["a1a2", "a1c1", "e1d1", "e1d2", "e1f1", "e1f2"]);
  });

  it("distinguishes moving away, blocking a line, and taking without losing the helper", () => {
    const position = { target: "d4", fen: "3r3k/8/8/8/3N4/8/B7/7K w - - 0 1" } as const;
    expect(defenseAnswers({ ...position, goal: "retreat" }).sort()).toEqual(
      ["d4b3", "d4b5", "d4c2", "d4c6", "d4e2", "d4e6", "d4f3", "d4f5"]);
    expect(defenseAnswers({ ...position, goal: "block" })).toEqual(["a2d5"]);
    const capture = { goal: "capture", target: "d4", fen: "R2r4/2b4k/8/8/3N4/8/8/7K w - - 0 1" } as const;
    expect(defenseResult(capture, "a8d8").outcome).toBe("wrong-answer");
    expect(defenseAnswers({ ...capture, fen: "R2r4/7k/8/8/3N4/8/8/7K w - - 0 1" })).toEqual(["a8d8"]);
  });

  it("does not describe a king escaping by taking a different piece as removing the checker", () => {
    const goal = { goal: "escape", fen: "4r2k/8/8/8/8/8/8/3bK3 w - - 0 1" } as const;
    expect(defenseResult(goal, "e1d1")).toMatchObject({ outcome: "completed", text: expect.stringContaining("stepped") });
  });
});

const white = "4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1";
const black = "r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1";
const castles = (fen: string) => defenseAnswers({ goal: "castle", fen }).sort();

describe("SQ-20 AC-02: castling is a legal king move, not just a clear lane", () => {
  it.each([
    [white, ["e1c1", "e1g1"]], [black, ["e8c8", "e8g8"]],
    ["4k3/8/8/8/8/8/8/RN2K2R w KQ - 0 1", ["e1g1"]],
    ["4k3/8/8/8/8/8/8/4K1NR w K - 0 1", ["none"]],
    ["4r1k1/8/8/8/8/8/8/R3K2R w KQ - 0 1", ["none"]],
    ["k4r2/8/8/8/8/8/8/4K2R w K - 0 1", ["none"]],
    ["k5r1/8/8/8/8/8/8/4K2R w K - 0 1", ["none"]],
    ["r3k2r/8/8/8/8/8/8/1R4K1 b kq - 0 1", ["e8c8", "e8g8"]],
    ["r3k2r/8/8/8/8/8/8/3R2K1 b kq - 0 1", ["e8g8"]],
    ["r3k2r/8/8/8/8/8/8/2R3K1 b kq - 0 1", ["e8g8"]],
    ["4k2r/8/8/8/8/8/8/4K2R w K - 0 1", ["e1g1"]],
  ] as const)("recognizes all and only permitted wings: %s", (fen, expected) => {
    expect(castles(fen)).toEqual(expected);
  });

  it("does not restore rights from home squares after a rook or king returns", () => {
    const game = legalPosition(white);
    for (const move of ["Rh2", "Kd7", "Rh1", "Ke8"]) game.move(move);
    expect(castles(game.fen())).toEqual(["e1c1"]);
    for (const move of ["Kd2", "Kd7", "Ke1", "Ke8"]) game.move(move);
    expect(castles(game.fen())).toEqual(["none"]);
    expect(() => legalPosition("4k3/8/8/8/8/8/8/4K3 w K - 0 1")).toThrow(/rights/);
    expect(() => legalPosition("4k3/8/8/8/8/8/8/3K3R w K - 0 1")).toThrow(/rights/);
    expect(() => legalPosition("4k3/8/8/8/8/8/8/4K2R w KK - 0 1")).toThrow(/rights/);
    expect(() => legalPosition("4k3/8/8/8/8/8/8/4K2R w K")).toThrow(/FEN/);
  });
});

describe("SQ-20 AC-01/02: independently enumerated answers on the published boards", () => {
  it.each([
    ["hop", "d4b3 d4b5 d4c2 d4c6 d4e2 d4e6 d4f3 d4f5"],
    ["leaves", "c6a6 c6b6 c6c1 c6c2 c6c4 c6c5 c6c7 c6c8 c6d6 c6e6 c6f6 c6g6 c6h6"],
    ["helper", "a8a6 a8c8"],
    ["pin", "a1a2 a1c1 e1d1 e1d2 e1f1 e1f2"],
    ["shield", "a2d5"],
    ["hunter", "a1d1 g4d1"],
    ["step", "e8d7 e8d8 e8f7 e8f8"],
    ["crossroads", "a8e8 c3e5 e1d1 e1d2 e1f1 e1f2"],
    ["knight", "e1d1 e1f1 e1f2 e2f3"],
    ["double", "e8d8 e8f7 e8f8"],
    ["corner", "none"],
    ["rook", "e1g1"],
    ["doors", "e8c8 e8g8"],
    ["crowded", "e1g1"],
    ["start", "none"],
    ["cross", "none"],
    ["land", "none"],
    ["return", "none"],
  ])("%s accepts every answer and no others", (id, expected) => {
    const board = defenseMissions.find(m => m.id === `defense-${id}`)!;
    expect(defenseAnswers(board).sort()).toEqual(expected.split(" "));
  });

  it.each([
    ["crowded", "e1c1", /between/],
    ["start", "e8g8", /out of check/],
    ["cross", "e1g1", /cross f1/],
    ["land", "e8c8", /land on c8/],
    ["return", "e1g1", /lost the right/],
  ] as const)("explains the actual obstacle on %s", (id, code, reason) => {
    const board = defenseMissions.find(m => m.id === `defense-${id}`)!;
    expect(defenseResult(board, code)).toMatchObject({ outcome: "illegal-move", text: expect.stringMatching(reason) });
  });
});

describe("SQ-20 AC-03: open practice and recall", () => {
  it.each([
    ["double", /only.*king/i, /capture|block/i],
    ["knight", /king|take/i, /block/i],
    ["doors", /can castle/i, /cannot castle/i],
  ] as const)("coaches a rejected no-move answer using only real alternatives on %s", (id, expected, rejected) => {
    const board = defenseMissions.find(m => m.id === `defense-${id}`)!;
    const result = defenseResult(board, "none");
    expect(result.outcome).toBe("wrong-answer");
    expect(result.text).toMatch(expected);
    expect(result.text).not.toMatch(rejected);
  });

  it("keeps supported, independent and historical evidence separate", () => {
    const id = "defense-knight";
    const state = explorer();
    const helped = retainHelp(state, state.activeId!, id, "hinted");
    const miss = play(helped, id, undefined, { outcome: "illegal-move" });
    const solved = play(importBackup(exportBackup(miss), miss.revision), id);
    const [profile] = solved.profiles;
    expect(profile.history.map(e => [e.diagnostic, e.assistance])).toEqual([["illegal-move", "hinted"], ["solved", "hinted"]]);
    expect(recallFor(profile, returning).queue[0]).toMatchObject({ activityId: "defense-crossroads" });
    expect(profile.journey).toEqual(state.profiles[0].journey);
    expect(profile.badges).toEqual([]);
    expect(() => play(state, id, undefined, { outcome: "progress" })).toThrow(/diagnostic/);
    expect(play(state, "defense-rook").profiles[0].history[0].assistance).toBe("demonstrated");
  });

  it("registers two-color boards with distinct practice goals outside both routes and Daily pools", () => {
    expect(new Set(defenseMissions.map(m => m.fen)).size).toBe(18);
    for (const m of defenseMissions) {
      expect(missionById(m.id)).toEqual(m);
      const concept = m.goal === "castle" ? "castling" : m.goal === "escape" ? "escape-check" : "protect-a-piece";
      expect(missionSkills(m)).toEqual([`defense-${concept}`]);
      expect(worldDefinitionFor(m).id).toBe(concept === "protect-a-piece" ? "guardian" : "rescue");
      expect(curriculum.lookup({ activityId: m.id, contentVersion: 1 })).toMatchObject({
        conceptId: `defense.${concept}`, mode: "world", side: m.fen.includes(" w ") ? "white" : "black",
      });
      expect([...dailyCatalog, ...dailyPuzzleCatalog, ...classicStops, ...journeyStops].some(item => item.id === m.id)).toBe(false);
    }
    for (const concept of ["castling", "escape-check", "protect-a-piece"]) {
      expect(new Set(curriculum.forConcept(`defense.${concept}`).map(m => m.side))).toEqual(new Set(["white", "black"]));
    }
  });

  it("rejects a non-check masquerading as mate and impossible protection tasks", () => {
    const board = defenseMissions.find(m => m.goal === "escape")!;
    expect(() => validateDefensePack([{ ...board, fen: white }])).toThrow(/check/);
    expect(() => validateDefensePack([{ ...board, goal: "guard", target: "e1", fen: white }])).toThrow(/target/);
    expect(() => validateDefensePack([{ ...board, goal: "block", target: "a1", fen: white }])).toThrow(/attack/);
  });
});
