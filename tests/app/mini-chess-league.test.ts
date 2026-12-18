import { describe, expect, it } from "vitest";
import { leagueStages, leagueTurn, type LeagueStage } from "../../src/miniChessLeague";

const [pawns, knights, rook, comparison, kings, net, balanced] = leagueStages;
const turn = (stage: LeagueStage, line = "") => leagueTurn(stage, line ? line.split(" ") : []);

describe("SQ-26 AC-01: Mini Chess League", () => {
  it("offers seven playable starts, with kings only on the three chess boards", () => {
    expect(leagueStages.map(stage => stage.kind)).toEqual(["race", "collect", "rook", "collect", "chess", "chess", "chess"]);
    for (const stage of leagueStages) {
      const start = turn(stage);
      const squares = start.position.pieces.map(p => p.square).concat(start.targets);
      expect(new Set(squares).size).toBe(squares.length);
      expect(start.position.pieces.filter(p => p.type === "king")).toHaveLength(stage.kind === "chess" ? 2 : 0);
      expect(start.moves.length).toBeGreaterThan(1);
      expect(start.result).toBeUndefined();
      for (const move of start.moves) {
        const next = turn(stage, move);
        expect(next.position.turn).not.toBe(start.position.turn);
        expect(next.result ? next.moves.length === 0 : next.moves.length > 0).toBe(true);
      }
    }
  });

  it("races in both directions, rejects a double turn and stops on blocked pawns", () => {
    expect(turn(pawns, "c5b6 g5f4 b6b7 f4f3 b7b8").result).toEqual({ winner: "white", reason: "finish" });
    expect(() => turn(pawns, "c5b6 b6b7")).toThrow();
    expect(turn(pawns).moves).not.toContain("f4g4");
    expect(turn(pawns, "c5c6 b6b5 c6c7 b5b4 c7c8").moves).toEqual([]);
    expect(turn({ ...pawns, pieces: [
      { type: "pawn", color: "white", square: "e3" }, { type: "pawn", color: "black", square: "e5" },
    ] }, "e3e4").result).toEqual({ reason: "blocked" });
  });

  it("removes each star once and compares diagonals with jumps without captures", () => {
    expect(turn(knights, "b1c3 g8f6").targets).toEqual(["e4"]);
    expect(turn(knights, "b1c3 g8f6 c3e4").result).toEqual({ winner: "white", reason: "stars" });
    expect(turn(knights, "b1c3 g8f6 c3b1 f6g8 b1c3").score.white).toBe(1);
    expect(turn(comparison, "g8f6 c1e3 f6d5").result).toEqual({ winner: "black", reason: "stars" });
    expect(turn(comparison, "g8f6 c1e3 f6g8 e3c5").result).toEqual({ winner: "white", reason: "stars" });
    expect(turn(knights, "b1c3 g8f6 c3d5").moves).not.toContain("f6d5");
    expect(turn(comparison, "g8f6 c1e3 f6h5 e3d2 h5f4").moves).not.toContain("d2g5");
  });

  it("limits a rook ray and ends the chase on capture or a pawn crossing", () => {
    expect(turn(rook, "a1a5 f5f4").moves).not.toContain("a5d5");
    expect(turn(rook, "a1a4 b5a4").result).toEqual({ winner: "black", reason: "capture" });
    expect(turn(rook, "a1a2 f5f4 a2a1 f4f3 a1a2 f3f2 a2a1 f2f1").result).toEqual({ winner: "black", reason: "finish" });
    expect(turn(rook, "a1a5 b5b4 a5d5 f5f4 d5b5 b4b3 b5b3 f4f3 b3f3").result).toEqual({ winner: "white", reason: "capture" });
  });

  it("requires an explicit promotion and keeps king safety for either side", () => {
    const options = turn(kings, "h3h2 c6b7").moves;
    expect(options.filter(move => move.startsWith("h2h1")).sort()).toEqual(["h2h1b", "h2h1n", "h2h1q", "h2h1r"]);
    expect(() => turn(kings, "h3h2 c6b7 h2h1")).toThrow();
    const promoted = turn(kings, "h3h2 c6b7 h2h1n");
    expect(promoted.position.pieces).toContainEqual({ square: "h1", type: "knight", color: "black" });
    expect(promoted.result).toEqual({ winner: "black", reason: "promotion" });
    expect(turn(kings).moves).not.toContain("e6e5");
    expect(turn(kings, "e6d6 c6b7 d6c6 b7b8r").result).toEqual({ winner: "white", reason: "promotion" });
  });

  it("distinguishes mate, stalemate and a live check without ever taking a king", () => {
    expect(turn(net, "b1h1").result).toEqual({ winner: "white", reason: "mate" });
    expect(turn(net, "b1b5").result).toEqual({ reason: "stalemate" });
    expect(() => turn(net, "b1h1 h8g8")).toThrow();
    expect(() => turn({ ...net, fen: "7k/7R/8/8/8/8/8/4K3 w - - 0 1" })).toThrow(/king in check/);
    const check = turn(balanced, "h8h1");
    expect(check.check).toBe(true);
    expect(check.moves).toContain("e1f2");
    expect(check.moves).not.toContain("d2d4");
    expect(check.position.pieces.filter(piece => piece.type === "king")).toHaveLength(2);
  });

  it("replays actual history for en passant and repetition, including alternate responses", () => {
    const afterDouble = turn(balanced, "g7g5");
    expect(afterDouble.moves).toEqual(expect.arrayContaining(["f5g6", "d2d4"]));
    expect(turn(balanced, "g7g5 f5g6").position.pieces.some(p => p.square === "g5")).toBe(false);
    expect(turn(balanced, "g7g5 d2d4 e7e6").moves).not.toContain("f5g6");
    expect(turn(balanced, "h8h7 a1a2 h7h8 a2a1 h8h7 a1a2 h7h8 a2a1").result).toEqual({ reason: "repetition" });
  });

  it("bounds reversible play and refuses all further moves at the cap", () => {
    const line = Array.from({ length: knights.limit }, (_, i) => ["b1a3", "g8h6", "a3b1", "h6g8"][i % 4]);
    const end = leagueTurn(knights, line);
    expect(end.result).toEqual({ reason: "limit" });
    expect(end.moves).toEqual([]);
    expect(() => leagueTurn(knights, [...line, "b1a3"])).toThrow();
    expect(turn(knights).score).toEqual({ white: 0, black: 0 });
  });

  it("rejects terminal starts and gives chess results priority over practice stops", () => {
    expect(() => turn({ ...net, fen: "7k/5K2/8/8/8/8/8/8 w - - 0 1" })).toThrow(/finished/);
    expect(turn({ ...net, limit: 1 }, "b1h1").result).toEqual({ winner: "white", reason: "mate" });
    expect(turn({ ...net, limit: 1 }, "b1c1").result).toEqual({ reason: "limit" });
    const lonePawn = { ...kings, fen: "7k/P7/8/8/8/8/8/4K3 w - - 0 1" };
    expect(turn(lonePawn, "a7a8n").result).toEqual({ reason: "material" });
    expect(turn({ ...net, fen: "7k/5K2/1p4P1/8/8/8/8/1R6 w - - 99 80" }, "b1c1").result).toEqual({ reason: "fifty" });
  });
});
