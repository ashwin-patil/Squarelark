import { Chess, type Move } from "chess.js";
import { describe, expect, it } from "vitest";
import authored from "../../content/mixed-tactics.json";
import { mixedAnswers, mixedResult, mixedSchema, validateMixedPack } from "../../src/mixedTactics";
import { catalog, dailyCatalog, worldDefinitionFor } from "../../src/engine";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleCatalog, dailyPuzzleSetFor } from "../../src/dailyPuzzles";
import { exportBackup, importBackup, retainHelp } from "../../src/learning";
import { planPractice } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { explorer, play, returning } from "../fixtures/recall";

const boards = mixedSchema.array().parse(authored);
const board = (id: string) => boards.find(b => b.id === `climb-${id}`)!;
// Cross-checked outside the app with python-chess. No answer keys ship in the content.
const matrix = [
  ["pocket", "w", "b5"], ["leaf", "b", "g5"], ["nook", "w", "a8"], ["tent", "b", "h1"],
  ["two", "b", "e4"], ["pair", "w", "b4"], ["still", "w", "d6"], ["string", "b", "e3"],
  ["tail", "w", "g5"], ["line", "b", "h8"], ["hide", "w", "e4"], ["curtain", "b", "d5"],
  ["watch", "w", "c6"], ["buddy", "b", "d3"], ["door", "w", "a1"], ["wings", "b", "d2"],
  ["brook", "w", "d5c7"], ["rain", "b", "g8g1"], ["moss", "w", "none"], ["cloud", "w", "f1f6"],
  ["pine", "w", "f2f3 f2f4 g1f1 g2g3 g2g4 h2h3 h2h4"], ["pond", "b", "d5d4"], ["acorn", "w", "c2c6"],
  ["bend", "b", "a1a4"], ["rock", "b", "c3b2 d4a4 d4d1"], ["bells", "w", "e2b5"], ["moon", "w", "c6e7"],
  ["stream", "b", "none"], ["dawn", "w", "g4g7"], ["fir", "w", "g2g4"], ["cave", "w", "b4e7"],
  ["dusk", "b", "a1a6 a1a7 a1f1 a1g1"], ["fern", "w", "d4f5"], ["snow", "b", "c4d3"],
];

describe("SQ-21 AC-01: independent tactical fixtures", () => {
  it("has a distinct verified board for each fixture and no silent additions", () => {
    expect(validateMixedPack(authored).map(b => b.id).sort()).toEqual(matrix.map(([id]) => `climb-${id}`).sort());
    expect(() => validateMixedPack([{ ...board("moss"), fen: board("brook").fen }])).toThrow(/answers/);
    expect(() => validateMixedPack([{ ...board("pine"), fen: board("brook").fen }])).toThrow(/mate threat/);
    expect(() => validateMixedPack([board("pair"), board("pair")])).toThrow(/Repeated/);
  });

  it.each(matrix)("%s: side %s, exactly %s", (id, side, codes) => {
    const b = board(id);
    expect(new Chess(b.fen).turn()).toBe(side);
    expect(mixedAnswers(b).sort()).toEqual(codes.split(" "));
    for (const code of codes.split(" ")) expect(mixedResult(b, code).outcome).toBe("completed");
  });

  it("rejects the tempting fork when a bishop can take the knight", () => {
    const fork = { goal: "gain", fen: "r3k3/8/8/3N4/8/8/8/7K w - - 0 1" } as const;
    expect(mixedResult(fork, "d5c7").outcome).toBe("completed");
    expect(mixedResult({ ...fork, fen: "rb2k3/8/8/3N4/8/8/8/7K w - - 0 1" }, "d5c7"))
      .toMatchObject({ outcome: "wrong-answer", text: expect.stringMatching(/b8.*c7/) });
  });

  it("distinguishes actual lines and legal guards from blockers and pinned attackers", () => {
    const pinned = new Chess(board("cloud").fen);
    pinned.move("Rxf6");
    expect(pinned.attackers("f6", "b")).toContain("d7");
    expect(pinned.moves()).not.toContain("Nxf6");
    expect(mixedAnswers({ ...board("cloud"), goal: "hanging" })).toContain("f6");
    expect(mixedAnswers({ ...board("cloud"), goal: "guards" })).not.toContain("d7");
    expect(mixedAnswers({ goal: "pins", fen: "3k4/8/3n4/8/3p4/8/8/3R2K1 w - - 0 1" })).toEqual([]);
    expect(mixedAnswers({ goal: "skewers", fen: "7k/8/8/r2KP1Q1/8/8/8/8 w - - 0 1" })).toEqual(["e5"]);
    expect(mixedResult(board("leaf"), "c5").outcome).toBe("wrong-answer");
    expect(mixedResult(board("brook"), "a8a7").outcome).toBe("illegal-move");
    expect(mixedResult(board("stream"), "f7f3").text).toMatch(/e2.*f3/);
    expect(mixedResult(board("pine"), "g1h1").text).toMatch(/e8.*e1.*mate/);
  });

  it("shows only the rook giving check after the discovery guide's knight jump", () => {
    const guide = board("hide");
    const game = new Chess(guide.fen);
    const [[from, to], [rook, king]] = guide.paths!;
    expect(game.move({ from, to }).piece).toBe("n");
    expect(game.get(rook)).toMatchObject({ type: "r", color: "w" });
    expect(game.get(king)).toMatchObject({ type: "k", color: "b" });
    expect(game.attackers(king, "w")).toEqual([rook]);
  });

  it("distinguishes an uncovered check, two checkers and supported mate", () => {
    for (const [id, code, checkers] of [
      ["fern", "d4f5", ["d1"]], ["bells", "e2b5", ["b5", "e1"]], ["dawn", "g4g7", ["g7"]],
    ] as const) {
      const game = new Chess(board(id).fen);
      game.move(code);
      expect(game.attackers(game.findPiece({ color: "b", type: "k" })[0], "w").sort()).toEqual(checkers);
      if (id === "dawn") expect(game.attackers("g7", "w")).toContain("f6");
    }
  });

  // Verify the claimed prize, not just any positive score. A block can move the
  // prize (fir and fern), and a trapped knight can choose either exit.
  it.each([
    ["brook", "d5c7", "r"], ["pond", "d5d4", "r"], ["fir", "g2g4", "r"], ["bend", "a1a4", "q"],
    ["moon", "c6e7", "r"], ["fern", "d4f5", "r"], ["cave", "b4e7", "r"],
    ["rock", "c3b2", "n"], ["rock", "d4a4", "n"], ["rock", "d4d1", "n"],
    ["acorn", "c2c6", "n"], ["cloud", "f1f6", "r"],
  ])("%s: %s survives every legal reply", (id, code, prize) => {
    const game = new Chess(board(id).fen);
    const first = game.move(code);
    const replies = game.moves({ verbose: true });
    expect(replies.length).toBeGreaterThan(0);
    for (const reply of replies) {
      const next = new Chess(reply.after);
      expect(next.isCheckmate()).toBe(false);
      if (first.captured && !reply.captured) continue;
      const wins = next.moves({ verbose: true }).filter(move => move.captured === prize).some(move =>
        new Chess(move.after).moves({ verbose: true }).every(answer => !answer.san.endsWith("#") &&
          (!answer.captured || (id === "pond" && answer.captured === "p" && answer.to === "e3"))));
      expect(wins, reply.san).toBe(true);
    }
  });

  it.each(["pine", "dusk", "rain", "bells", "dawn"])("%s: independently filters every mate or escape", id => {
    const b = board(id);
    const candidates = new Chess(b.fen).moves({ verbose: true });
    const isMate = (move: Move) => new Chess(move.after).isCheckmate();
    const expected = candidates.filter(move => b.goal === "save"
      ? !new Chess(move.after).moves({ verbose: true }).some(isMate) : isMate(move));
    expect(mixedAnswers(b).sort()).toEqual(expected.map(move => move.lan).sort());
  });

  it.each(["moss", "stream"])("%s: every legal try has a concrete refutation", id => {
    const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: Infinity };
    const value = (move: Move) => move.captured ? values[move.captured] : 0;
    const refutations: Record<string, string> = { d5c7: "b8c7", d5b6: "a8a7", f7h7: "h1g2", f7f3: "e2f3", f7f5: "f3c6" };
    for (const move of new Chess(board(id).fen).moves({ verbose: true })) {
      const game = new Chess(move.after);
      const reply = game.move(refutations[move.lan] ?? (id === "moss" ? "e8f8" : "f3h5"));
      const cost = value(reply) - value(move);
      expect(cost).toBeGreaterThanOrEqual(0);
      for (const follow of game.moves({ verbose: true }).filter(m => value(m) > cost)) {
        const responses = new Chess(follow.after).moves({ verbose: true });
        expect(responses.some(m => cost + value(m) >= value(follow)), `${move.lan} ${reply.lan} ${follow.lan}`).toBe(true);
      }
    }
  });
});

describe("SQ-21: recognizing a relationship is not solving a new board", () => {
  it("reserves Daily for Mountain play and always has a non-guided review in the right concept", () => {
    for (const b of boards) {
      expect(worldDefinitionFor(b).id).toBe(b.stage === "move" ? "tactics" : "patterns");
      expect(dailyCatalog).not.toContainEqual(b);
      expect(dailyPuzzleCatalog.some(m => m.id === b.id)).toBe(b.stage === "move");
      const ref = curriculum.lookup({ activityId: b.id, contentVersion: 1 });
      expect(ref).toMatchObject({ conceptId: `mixed.${b.topic}`, side: b.fen.includes(" w ") ? "white" : "black" });
      if (b.stage !== "guide") continue;
      const guided = play(explorer(), b.id);
      const [review] = recallFor(guided.profiles[0], returning).queue;
      expect(curriculum.lookup(review)).toMatchObject({ format: "mixed-match", conceptId: ref.conceptId, variant: { kind: "example" } });
      expect(planPractice(guided.profiles[0], returning, "quick").activityIds).not.toContain("climb-brook");
    }
  });

  it("keeps help after backup restore and never reclassifies an attempted board as unfamiliar", () => {
    const matched = play(explorer(), "climb-pair");
    const pending = retainHelp(matched, matched.activeId!, "climb-brook", "hinted");
    const restored = importBackup(exportBackup(pending), pending.revision);
    expect(dailyPuzzleSetFor(restored.profiles[0], {}, returning.today).steps[2].activityId).not.toBe("climb-brook");
    const helped = play(restored, "climb-brook");
    expect(helped.profiles[0].history.at(-1)?.assistance).toBe("hinted");
    const repeated = play(helped, "climb-brook", returning);
    const track = recallFor(repeated.profiles[0], returning).concepts[0];
    expect(track.evidence.transfer).toBeUndefined();
    expect(repeated.profiles[0].badges).toEqual([]);
  });
  it("offers an unfamiliar move only after independent recognition, never after a demonstration", () => {
    expect(catalog.find(m => m.id === "climb-brook")).toMatchObject({ kind: "mixed" });
    const guided = play(explorer(), "climb-two");
    const daily = (state: typeof guided) => dailyPuzzleSetFor(state.profiles[0], {}, returning.today).steps[2];
    expect(daily(guided).purpose).toBe("starter");
    expect(recallFor(guided.profiles[0], returning).queue[0].activityId).toBe("climb-pair");
    expect(daily(play(guided, "climb-pair", undefined, { assistance: "hinted" })).purpose).toBe("starter");
    const matched = play(guided, "climb-pair");
    expect(daily(matched)).toMatchObject({ activityId: "climb-brook", purpose: "transfer" });
    expect(curriculum.lookup(daily(matched)).conceptId).toBe("mixed.forks");
    const solve = play(matched, "climb-brook", returning);
    expect(recallFor(solve.profiles[0], returning).concepts[0].evidence.transfer)
      .toEqual({ source: "turn-1", target: "turn-2" });
  });
});
