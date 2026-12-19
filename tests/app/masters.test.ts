import { Chess, type Move } from "chess.js";
import { expect, it } from "vitest";
import { catalog, mastersMissions, worldDefinitions } from "../../src/engine";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { journeyStops } from "../../src/journey";
import { mastersTurn, validateMasters } from "../../src/masters";
import { keys } from "../fixtures/masters";

const codes = (moves: Move[]) => moves.map(move => move.lan).sort();
const mates = (game: Chess) => game.moves({ verbose: true }).filter(move => new Chess(move.after).isCheckmate());

it("SQ-25 AC-02: adds distinct mixed positions without moving old activities into new pools", () => {
  expect(mastersMissions).toHaveLength(30);
  expect(catalog.filter(m => m.kind !== "masters")).toHaveLength(312);
  expect(worldDefinitions).toHaveLength(15);
  expect(worldDefinitions.find(w => w.id === "puzzles")?.activities).toEqual(mastersMissions);
  expect(journeyStops).toHaveLength(40);
  expect([...dailyPuzzleCatalog, ...journeyStops].some(m => m.kind === "masters")).toBe(false);
  const seen = new Set(catalog.flatMap(m => m.kind !== "masters" && "fen" in m ? [m.fen.split(" ")[0]] : []));
  for (const board of mastersMissions) {
    const layout = board.fen.split(" ")[0];
    expect(seen.has(layout), board.id).toBe(false);
    seen.add(layout);
    const turn = mastersTurn(board);
    expect(turn.play("a1a1").outcome).toBe("illegal-move");
    expect(codes(turn.answers), board.id).toEqual(keys.get(board.id)?.split(" "));
    expect(turn.answers.length).toBeLessThan(turn.moves.length);
    for (const move of turn.moves) {
      const result = turn.play(move.lan);
      if (result.outcome === "progress") {
        const game = new Chess(board.fen);
        game.move(move);
        game.move(result.reply);
        const next = mastersTurn(board, move.lan);
        expect(next.game.fen()).toBe(game.fen());
        const wins = board.goal === "mate-two" ? mates(game) : game.moves({ verbose: true }).filter(m =>
          m.captured === "q" && !new Chess(m.after).moves({ verbose: true }).some(r => r.to === m.to));
        expect(codes(next.answers)).toEqual(codes(wins));
        expect(wins.length).toBeGreaterThan(0);
        for (const answer of next.moves) expect(next.play(answer.lan).outcome).toBe(
          wins.some(m => m.lan === answer.lan) ? "completed" : "wrong-answer");
      } else if (board.goal === "rescue" || board.goal === "knight" || board.goal === "file" || board.goal === "take") {
        const after = new Chess(move.after);
        const safe = !after.moves({ verbose: true }).some(reply => reply.to === move.to && reply.captured);
        const fits = board.goal === "take" ? !!move.captured && move.captured !== "p" :
          !move.captured && !after.isCheck() && (board.goal === "rescue" ? move.from === board.target :
            board.goal === "knight" ? move.piece === "n" && ["d4", "e4", "d5", "e5"].includes(move.to) :
              move.piece === "r" && move.from[0] !== move.to[0] &&
                !after.board().flat().some(p => p?.type === "p" && p.square[0] === move.to[0]));
        expect(result.outcome, `${board.id} ${move.lan}`).toBe(fits && safe && !after.isGameOver() ? "completed" : "wrong-answer");
      }
    }
  }
});

it("AC-02: independently finds every key, defense and finish, not just one cooperative line", () => {
  const sides = new Set<string>();
  let split = false, alternatives = false;
  for (const board of mastersMissions.filter(b => b.goal === "mate" || b.goal === "mate-two")) {
    const game = new Chess(board.fen);
    const turn = mastersTurn(board);
    if (board.goal === "mate") {
      expect(codes(turn.answers)).toEqual(codes(mates(game)));
      continue;
    }
    sides.add(game.turn());
    expect(mates(game)).toHaveLength(0);
    const keys = game.moves({ verbose: true }).filter(move => {
      const replies = new Chess(move.after).moves({ verbose: true });
      const forced = replies.length > 0 && replies.every(reply => {
        const child = new Chess(reply.after);
        return child.moves().some(san => san.endsWith("#"));
      });
      if (forced && replies.length > 1) split = true;
      expect(turn.play(move.lan).outcome, move.lan).toBe(forced ? "progress" : "wrong-answer");
      return forced;
    });
    if (keys.length > 1) alternatives = true;
    expect(codes(turn.answers)).toEqual(codes(keys));
  }
  expect(sides).toEqual(new Set(["w", "b"]));
  expect(split && alternatives).toBe(true);
});

it("AC-02: rejects a faster mate, a bad reply, and a defense that spoils the shown finish", () => {
  const board = mastersMissions.find(m => m.id === "masters-21")!;
  expect(() => validateMasters([{ ...board, fen: "6k1/5ppp/8/8/8/8/5PPP/R3R1K1 w - - 0 1" }])).toThrow(/mate in one/i);
  expect(() => validateMasters([{ ...board, replies: { a1a8: "e2e7" } }])).toThrow(/reply/i);
  // The rook can still block on e8, but now the king can run to h7 instead.
  expect(() => validateMasters([{ ...board, fen: "6k1/5pp1/8/8/8/8/4rPPP/R3R1K1 w - - 0 1" }])).toThrow(/defense/i);
});

it("AC-02: the illustrated queen win is not forced: the king can guard e1 instead", () => {
  const board = mastersMissions.find(m => m.id === "masters-27")!;
  const game = new Chess(board.fen);
  game.move("Re8+");
  game.move("Kd2");
  game.move("Rxe1");
  expect(game.moves()).toContain("Kxe1");
  expect(() => validateMasters([{ ...board, replies: { a8e8: "e3d2" } }])).toThrow(/demonstration/i);
});
