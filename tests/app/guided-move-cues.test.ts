import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { pieceNames } from "../../src/engine";
import { act, startGame } from "../../src/fullChess";
import { guidedMoveCues } from "../../src/guidedMoveCues";
import { createProfile, introduce } from "../../src/learning";
import { leagueStages, leagueTurn } from "../../src/miniChessLeague";
import { recallWithEvidence } from "../../src/recall";
import { explorer, play, returning, visit } from "../fixtures/recall";

const setup = { stage: 9, side: "white", level: "friendly", generation: 1 } as const;
const familiar = new Set(pieceNames);

describe("#121 AC-01: independent movement by this explorer", () => {
  it("ignores introductions, recognition, guided copies, help, blockers and quick corrections", () => {
    const fresh = explorer();
    let state = introduce(fresh, fresh.activeId!, ["movement", "rook"]);
    for (const id of ["piece-04", "move-pawn-01", "fluency-rook-footprints", "fluency-rook-first-stop"])
      state = play(state, id);
    state = play(state, "move-pawn-02", visit, { assistance: "hinted" });
    state = play(state, "move-knight-02", visit, { outcome: "bad-trace" });
    state = play(state, "move-knight-02");
    const turn = leagueTurn(leagueStages[0], []);
    const before = recallWithEvidence(state.profiles[0], visit).knownMovement;
    expect(before.size).toBe(0);
    expect(guidedMoveCues(turn, "c5", before)).toBeUndefined();
    state = play(state, "move-pawn-02", returning);
    const after = recallWithEvidence(state.profiles[0], returning).knownMovement;
    expect(after).toEqual(new Set(["pawn"]));
    expect(guidedMoveCues(turn, "c5", after)?.destinations.size).toBe(2);
    expect(guidedMoveCues(startGame(setup), "b1", after)).toBeUndefined();
    const other = createProfile(state, "Leaf", "frog").profiles[1];
    expect(guidedMoveCues(turn, "c5", recallWithEvidence(other, returning).knownMovement)).toBeUndefined();
  });

  it("shows both jumps in guided chess but not in independent play or on the opponent's turn", () => {
    const independent = startGame({ ...setup, stage: 10 });
    expect(guidedMoveCues(independent, "b1", familiar)).toBeUndefined();
    for (const game of [startGame({ ...setup, stage: 8 }), act(independent, { type: "switch" })]) {
      expect(guidedMoveCues(game, "b1", familiar)?.destinations).toEqual(new Map([["a3", "move"], ["c3", "move"]]));
      expect(guidedMoveCues(game, "b8", familiar)).toBeUndefined();
      expect(guidedMoveCues(game, undefined, familiar)).toBeUndefined();
    }
    expect(guidedMoveCues(startGame({ ...setup, side: "black" }), "e2", familiar)).toBeUndefined();
  });
});

describe("#121 AC-02: every allowed destination, not just an example", () => {
  it("matches all League starts, blocked rook rays, no-capture jumps, check replies and promotions", () => {
    const turns = [
      ...leagueStages.map(stage => leagueTurn(stage, [])),
      leagueTurn(leagueStages[2], ["a1a5", "f5f4"]),
      leagueTurn(leagueStages[1], ["b1c3", "g8f6", "c3d5"]),
      leagueTurn(leagueStages[6], ["h8h1"]),
      leagueTurn(leagueStages[4], ["h3h2", "c6b7"]),
    ];
    for (const turn of turns) {
      for (const { square } of turn.position.pieces) {
        const expected = new Map(turn.moves.filter(code => code.startsWith(square)).map(code => {
          const to = code.slice(2, 4);
          const capture = turn.position.pieces.some(p => p.square === to && p.color !== turn.position.turn);
          return [to, capture ? "capture" : "move"];
        }));
        expect(guidedMoveCues(turn, square, familiar)?.destinations ?? new Map()).toEqual(expected);
      }
    }
  });

  it.each([
    ["pin", "4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1", "e2"],
    ["check", "4r2k/8/8/8/8/8/3B4/4K3 w - - 0 1", "d2"],
    ["castling", "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1"],
    ["unsafe transit", "4kr2/8/8/8/8/8/8/4K2R w K - 0 1", "e1"],
    ["black pawn", "4k3/3p4/4B3/8/8/8/8/4K3 b - - 0 1", "d7"],
    ["promotion with capture", "1r5k/P7/8/8/8/8/8/4K3 w - - 0 1", "a7"],
  ])("agrees with chess.js for %s", (_, fen, from) => {
    const game = new Chess(fen);
    const match = startGame({ ...setup, side: game.turn() === "w" ? "white" : "black" }, fen);
    const moves = game.moves({ verbose: true }).filter(move => move.from === from);
    const expected = new Map(moves.map(move => [move.to, move.isCapture() ? "capture" : "move"]));
    expect(guidedMoveCues(match, from, familiar)?.destinations).toEqual(expected);
  });

  it("separates the en passant landing from the pawn, only for the immediate legal reply", () => {
    const stage = leagueStages[6];
    const cues = guidedMoveCues(leagueTurn(stage, ["g7g5"]), "f5", familiar);
    expect(cues?.destinations.get("g6")).toBe("en passant");
    expect(cues?.destinations.has("g5")).toBe(false);
    expect(cues?.enPassant).toEqual({ pawn: "g5", to: "g6" });
    const later = leagueTurn(stage, ["g7g5", "d2d4", "e7e6"]);
    expect(guidedMoveCues(later, "f5", familiar)?.destinations.has("g6")).toBe(false);
  });
});
