import { describe, expect, it } from "vitest";
import pack from "../../content/movement-fluency.json";
import { act, startGame } from "../../src/fullChess";
import { boardSquares } from "../../src/game";
import { fluencyAnswers, matchesFluencyAnswer, validateFluencyPack } from "../../src/movementFluency";

const piece = (square: string, type: string, color = "white") => ({ square, type, color });
const drill = {
  id: "fluency-fixture", piece: "rook", side: "white", from: "a1",
  title: "Test", instruction: "Test", hint: "Test", stage: "transfer", pieces: [],
};
const answers = (input: object) => fluencyAnswers(validateFluencyPack([{ ...drill, ...input }])[0]);

describe("SQ-17 AC-01 independent movement fixtures", () => {
  it("uses the first occupant on the chosen ray, whether capturable or friendly", () => {
    const pieces = [piece("a4", "pawn", "black"), piece("a6", "queen", "black"), piece("c1", "pawn")];
    expect(answers({ pieces, objective: { kind: "blocker", toward: "a8" } })).toEqual([["a4"]]);
    expect(answers({ pieces, objective: { kind: "blocker", toward: "h1" } })).toEqual([["c1"]]);
    expect(answers({ pieces, objective: { kind: "paint" } })).toEqual([["a4", "a3", "a2", "b1"]]);
  });

  it("gets knight edge landings without treating either drawn L as stops", () => {
    const pieces = [piece("a2", "pawn"), piece("a3", "rook"), piece("b1", "bishop"), piece("c1", "rook")];
    expect(answers({ piece: "knight", stage: "copy", pieces, objective: { kind: "trace", to: "b3" } }))
      .toEqual([["a1", "a2", "a3", "b3"], ["a1", "b1", "b2", "b3"]]);
    expect(answers({ piece: "knight", pieces, objective: { kind: "paint" } })).toEqual([["b3", "c2"]]);
  });

  it("distinguishes a pawn's forward step, starting double step and diagonal captures in both colors", () => {
    const white = { piece: "pawn", from: "b2", pieces: [piece("a3", "rook", "black"), piece("c3", "pawn"), piece("b1", "bishop", "black")] };
    const black = { piece: "pawn", side: "black", from: "b7", pieces: [piece("c6", "knight"), piece("a6", "pawn", "black"), piece("b8", "rook")] };
    for (const [fixture, expected] of [[white, ["b4", "a3", "b3"]], [black, ["b6", "c6", "b5"]]] as const) {
      const [mission] = validateFluencyPack([{ ...drill, ...fixture, objective: { kind: "paint" } }]);
      expect(fluencyAnswers(mission)).toEqual([expected]);
      expect(matchesFluencyAnswer(mission, boardSquares("white").filter(s => expected.some(target => target === s)))).toBe(true);
      expect(matchesFluencyAnswer(mission, boardSquares("black").filter(s => expected.some(target => target === s)))).toBe(true);
    }
    expect(answers({ ...black, pieces: [...black.pieces, piece("b6", "rook")], objective: { kind: "paint" } })).toEqual([["c6"]]);
    expect(answers({ ...black, stage: "copy", objective: { kind: "trace", to: "b5" } })).toEqual([["b7", "b6", "b5"]]);
  });

  it("accepts multiple real routes and door-opening moves, but no extra moves or jumps", () => {
    const [route, door] = validateFluencyPack([
      { ...drill, id: "fluency-route-fixture", objective: { kind: "route", to: "b2" } },
      { ...drill, id: "fluency-door-fixture", pieces: [piece("a3", "bishop")], objective: { kind: "open", to: "a5" } },
    ]);
    expect(fluencyAnswers(route)).toEqual([["a1", "a2", "b2"], ["a1", "b1", "b2"]]);
    expect(matchesFluencyAnswer(route, ["a1", "b1", "b2"])).toBe(true);
    expect(matchesFluencyAnswer(route, ["a1", "a2", "a1", "b2"])).toBe(false);
    expect(fluencyAnswers(door)).toEqual([["a3", "f8"], ["a3", "e7"], ["a3", "d6"], ["a3", "c5"], ["a3", "b4"], ["a3", "b2"], ["a3", "c1"]]);
    expect(matchesFluencyAnswer(door, ["a3", "a4"])).toBe(false);
  });

  it("distinguishes board geometry from check safety, and rejects a route that is already one move", () => {
    expect(answers({ piece: "king", pieces: [piece("h2", "rook", "black")], objective: { kind: "legal", to: "a2", answer: "yes" } })).toEqual([["yes"]]);
    expect(() => answers({ objective: { kind: "route", to: "a3" } })).toThrow(/two moves/);
  });

  it("requires all possible identities and rejects ambiguous single-piece prompts", () => {
    const objective = { kind: "identify", mode: "all", reaches: ["a4"], misses: [] };
    const [mission] = validateFluencyPack([{ ...drill, stage: "choose", objective }]);
    expect(fluencyAnswers(mission)).toEqual([["queen", "rook"]]);
    expect(matchesFluencyAnswer(mission, ["rook", "queen"])).toBe(true);
    expect(matchesFluencyAnswer(mission, ["rook"])).toBe(false);
    expect(() => answers({ stage: "choose", objective: { ...objective, mode: "one" } })).toThrow(/ambiguous/i);
    expect(answers({ stage: "choose", objective: { ...objective, mode: "one", misses: ["c3"] } })).toEqual([["rook"]]);
  });
});

describe("SQ-17 AC-03 original movement pack", () => {
  it("progresses from copying to choosing independently and solving distinct crowded boards for every piece and both colors", () => {
    const missions = validateFluencyPack(pack);
    for (const piece of ["pawn", "rook", "knight", "bishop", "queen", "king"]) {
      const progression = missions.filter(m => m.piece === piece);
      expect(progression.map(m => m.stage), piece).toEqual(["copy", "choose", "transfer", "transfer"]);
      expect(new Set(progression.map(m => m.side)), piece).toEqual(new Set(["white", "black"]));
      expect(new Set(progression.map(m => m.from)).size, piece).toBe(progression.length);
      expect(progression.filter(m => m.stage === "transfer").every(m => m.pieces.length >= 3), piece).toBe(true);
    }
    expect(new Set(missions.map(m => m.objective.kind))).toEqual(new Set(["trace", "legal", "identify", "blocker", "open", "paint", "route"]));
    const byId = new Map(missions.map(m => [m.id, m]));
    for (const [id, intended] of [
      ["fluency-pawn-crowd", ["c5"]],
      ["fluency-rook-first-stop", ["d6"]],
      ["fluency-knight-two-jumps", ["b8", "d7", "e5"]],
      ["fluency-bishop-open-diagonal", ["e2", "e4"]],
      ["fluency-queen-shared-footprints", ["queen", "rook"]],
      ["fluency-king-two-steps", ["a1", "b2", "c2"]],
    ] as const) {
      expect(matchesFluencyAnswer(byId.get(id)!, intended), id).toBe(true);
    }
  });

  it("SQ-30 AC-03: accepts both king drill routes but rejects the attacked b1 landing in full chess", () => {
    const route = validateFluencyPack(pack).find(board => board.id === "fluency-king-two-steps");
    if (!route) throw new Error("Missing king route fixture");
    expect(fluencyAnswers(route)).toEqual(expect.arrayContaining([["a1", "b1", "c2"], ["a1", "b2", "c2"]]));
    expect(fluencyAnswers(route)).toHaveLength(2);

    const fullGame = startGame({ stage: 9, side: "white", level: "friendly", generation: 1 },
      "7k/8/8/8/8/2n5/Pb6/K7 w - - 0 1");
    expect(act(fullGame, { type: "move", code: "a1b1" })).toBe(fullGame);
    expect(act(fullGame, { type: "move", code: "a1b2" }).history.at(-1)?.lan).toBe("a1b2");
  });

  it("rejects duplicated puzzles, overlapping pieces and an authored verdict that disagrees with the board", () => {
    const position = pack.find(m => m.id === "fluency-rook-first-stop")!;
    expect(() => validateFluencyPack([position, { ...position, id: "fluency-clone", pieces: position.pieces.toReversed() }])).toThrow(/Duplicate fluency position/);
    expect(() => validateFluencyPack([{ ...position, from: position.pieces[0].square }])).toThrow(/Overlapping/);
    expect(() => answers({ objective: { kind: "legal", to: "a3", answer: "no" } })).toThrow(/Wrong verdict/);
  });
});
