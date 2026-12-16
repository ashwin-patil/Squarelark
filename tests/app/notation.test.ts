import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { dailyCatalog, missionSkills, notationCatalog, validateCatalog } from "../../src/engine";
import { notationExamples, notationExplanation, notationGame, notationMove, notationPosition, notationPrompt, notationQuestion, notationStages, notationTopic, notationTopics, validateNotation } from "../../src/notation";
import { notationMoves } from "../fixtures/curriculum";

const example = (id: string) => {
  const found = notationExamples.find(example => example.id === `notation-${id}`);
  if (!found) throw new Error(`Unknown fixture: ${id}`);
  return found;
};
describe("bounded legal notation curriculum", () => {
  it("offers 3-5 original tasks per teaching section, with a guided opener and no advanced symbols in basics", () => {
    expect(validateCatalog(notationCatalog)).toEqual(notationCatalog);
    expect(notationStages).toEqual(["basics", "symbols", "complete", "records"]);
    for (const topic of notationTopics) {
      const tasks = notationExamples.filter(task => task.topic === topic.id);
      expect(tasks.length).toBeGreaterThanOrEqual(3);
      expect(tasks.length).toBeLessThanOrEqual(5);
      expect(tasks.map(task => task.guided)).toEqual([true, ...tasks.slice(1).map(() => false)]);
      expect(new Set(tasks.map(task => `${task.fen}/${task.setup}/${task.san}/${task.result}/${task.annotation}`)).size).toBe(tasks.length);
    }
    for (const task of notationExamples.filter(task => notationTopic(task).stage === "basics")) {
      expect(notationPrompt(task)).toMatch(/^[KQRBN]?[a-h][1-8]$/);
      expect(notationQuestion(task)).toBeNull();
    }
    expect(dailyCatalog.some(m => m.kind === "notation")).toBe(false);
    expect(missionSkills(notationCatalog[0])).toEqual(["notation-pawns"]);
  });
  it("plays every authored SAN and preserves the original source/destination/promotion by ID", () => {
    const played = new Map<string, string>();
    for (const task of notationExamples) {
      validateNotation(task);
      const move = notationMove(task);
      const game = notationGame(task); game.move(move);
      expect(notationPosition(game).pieces.some(piece => piece.square === move.to), task.id).toBe(true);
      expect(notationExplanation(task).length).toBeGreaterThan(0);
      played.set(task.id, move.from + move.to + (move.promotion ?? ""));
    }
    for (const [topic, moves] of Object.entries(notationMoves)) {
      moves.forEach((move, i) => {
        const id = `notation-${topic}-0${i + 1}`;
        expect(played.get(id), id).toBe(move);
      });
    }
  });
  it("requires canonical uppercase SAN, disambiguation and accurate check/mate suffixes", () => {
    for (const [id, san] of [["captures-02", "rxb4"], ["disambiguation-01", "Nd2"], ["disambiguation-02", "Ra2"], ["disambiguation-03", "Qac3"], ["checks-01", "Re8"], ["checks-01", "Re8#"]]) {
      expect(() => validateNotation({ ...example(id), san })).toThrow("No legal canonical");
    }
    for (const id of ["checks-01", "checks-02", "checks-03", "checks-04"]) {
      const task = example(id), game = notationGame(task);
      game.move(notationMove(task));
      expect(game.isCheck()).toBe(true);
      expect(game.isCheckmate()).toBe(id === "checks-03" || id === "checks-04");
      expect(game.moves().length === 0).toBe(game.isCheckmate());
    }
  });
  it("moves both castling pieces and rejects missing rights, blockers and attacked king paths", () => {
    for (const [id, king, rook, empty] of [
      ["castling-01", "g1", "f1", "h1"], ["castling-02", "c1", "d1", "a1"],
      ["castling-03", "g8", "f8", "h8"], ["castling-04", "c8", "d8", "a8"],
    ]) {
      const task = example(id), game = notationGame(task); game.move(notationMove(task));
      const pieces = notationPosition(game).pieces;
      expect(pieces.find(piece => piece.square === king)?.type).toBe("king");
      expect(pieces.find(piece => piece.square === rook)?.type).toBe("rook");
      expect(pieces.some(piece => piece.square === empty)).toBe(false);
    }
    for (const fen of [
      "4k3/8/8/8/8/8/8/4K2R w - - 0 1",
      "4k3/8/8/8/8/8/8/4KB1R w K - 0 1",
      "4kr2/8/8/8/8/8/8/4K2R w K - 0 1",
      "k3r3/8/8/8/8/8/8/4K2R w K - 0 1",
      "4k1r1/8/8/8/8/8/8/4K2R w K - 0 1",
    ]) expect(() => validateNotation({ ...example("castling-01"), fen })).toThrow("No legal canonical");
    const game = notationGame(example("castling-01"));
    for (const move of ["Kf1", "Kf8", "Ke1", "Ke8"]) game.move(move);
    expect(game.moves()).not.toContain("O-O");
    expect(game.moves()).not.toContain("O-O-O");
  });
  it("removes the passed pawn only immediately after its double move and never exposes the king", () => {
    for (const id of ["en-passant-01", "en-passant-02", "en-passant-03"]) {
      const task = example(id), game = notationGame(task), move = notationMove(task);
      expect(move.isEnPassant()).toBe(true);
      game.move(move);
      const pieces = notationPosition(game).pieces;
      expect(pieces.some(piece => piece.square === move.to[0] + move.from[1])).toBe(false);
      expect(pieces.find(piece => piece.square === move.to)?.type).toBe("pawn");
    }
    const task = example("en-passant-01"), game = notationGame(task);
    expect(() => validateNotation({ ...task, fen: game.fen(), setup: [] })).toThrow("preceding double move");
    game.move("Nf3"); game.move("Nf6");
    expect(game.moves()).not.toContain("exd6");
    expect(() => validateNotation({ ...task, fen: "k3r3/3p4/8/4P3/8/8/8/4K3 b - - 0 1", setup: ["d5"] })).toThrow("No legal canonical");
  });
  it("requires the named promotion, including underpromotions, rather than silently choosing a queen", () => {
    for (const [i, piece] of ["q", "r", "b", "n"].entries()) {
      const task = example(`promotion-0${i + 1}`), game = notationGame(task), solution = notationMove(task);
      const options = game.moves({ verbose: true }).filter(move => move.from === solution.from && move.to === solution.to);
      expect(options.map(move => move.promotion).sort()).toEqual(["b", "n", "q", "r"]);
      game.move(notationMove(task));
      expect(game.get(solution.to)?.type).toBe(piece);
      expect(game.get(solution.from)).toBeUndefined();
    }
    expect(() => validateNotation({ ...example("promotion-01"), san: "a8" })).toThrow("No legal canonical");
  });
  it("reads numbering, all result tokens and all common annotation marks separately from SAN", () => {
    expect(["numbers-01", "numbers-02", "numbers-03"].map(id => notationPrompt(example(id)))).toEqual(["1. e4", "1... e5", "2. Nf3"]);
    expect(["numbers-01", "numbers-02", "numbers-03"].map(id => notationQuestion(example(id))?.answer)).toEqual(["White, move 1", "Black, move 1", "White, move 2"]);
    expect(["results-01", "results-02", "results-03", "results-04"].map(id => notationQuestion(example(id))?.answer)).toEqual(["White won", "Black won", "Draw", "Unfinished or unknown"]);
    const draw = notationGame(example("results-03")); draw.move("Qf7");
    expect(draw.isStalemate()).toBe(true);
    expect(draw.isCheck()).toBe(false);
    expect(() => validateNotation({ ...example("results-04"), result: "1-0" })).toThrow("Result does not match");
    expect(["annotations-01", "annotations-02", "annotations-03", "annotations-04", "annotation-nuance-01", "annotation-nuance-02", "annotation-nuance-03"]
      .map(id => notationQuestion(example(id))?.answer)).toEqual(["Good move", "Mistake", "Brilliant move", "Blunder", "Interesting move", "Dubious move", "No opinion given"]);
    expect(notationPrompt(example("annotations-03"))).toBe("1. Nf3!!");
    expect(notationMove(example("annotations-03")).san).toBe("Nf3");
    expect(new Chess().moves()).not.toContain("Nf3!!");
  });
});
