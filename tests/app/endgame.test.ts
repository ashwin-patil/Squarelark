import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import pack from "../../content/endgame.json";
import { endgameSchema, endgameTurn, validateEndgames } from "../../src/endgame";

const boards = pack.map(row => endgameSchema.parse(row));
const board = (name: string) => boards.find(row => row.id === `endgame-${name}`)!;

// Cooperative proof games, not lines for teaching or evaluating play. Each prefix
// starts at the standard initial position and leaves the named material plus kings.
const starts = {
  P: "g4 g5 f4 gxf4 e4 f5 exf5 Kf7 Qf3 h5 Qxb7 hxg4 Qxa7 Rxh2 Qxb8 Rxd2 Qxc7 Rxa2 Qxf4 Rxb2 Qxg4 Rxb1 Qxg8+ Kxg8 Rxb1 Rf2 Kxf2 e5 Rb7 Bxb7 Rh7 Kxh7 Bh6 Kxh6 Ke3 e4 Kd4 Kg7 Ke3 Qg5+ Ke2 Qxg1 f6+ Kxf6 Bh3 Qg4+ Bxg4 Kg6 Bxd7 Kf6 Ke3 Ke7 Kf2 Kxd7 Kg3 Kd6 Kg4 Ke6 Kg3 Kd6 Kf4 Kd5 Ke3 Kc4 Kf4 Bd5 Kf5 Bd6 Kg4 Bf4 Kxf4 e3 Kxe3 Bf3 Kxf3",
  p: "d4 e5 dxe5 Qf6 Qxd7+ Kxd7 exf6 gxf6 Bg5 fxg5 g4 Bb4+ c3 Bxc3+ Nxc3 Ke6 f4 gxf4 Ne4 h5 gxh5 Rxh5 Ng3 Rxh2 Rxh2 fxg3 Rh7 g2 Bxg2 Kf6 Bxb7 Bxb7 Rh8 Kg6 Rxg8+ Kf6 Rxb8 Rxb8 e3 Bg2 Nh3 Rxb2 Rb1 Rxa2 Rb3 Bxh3 Rb1 Ra1 Rxa1 Kg5 Rxa7 Kf5 Rxc7 Ke4 Kd2 Bd7 Rxd7 Ke5 Rd6 Kxd6 Kc3 Kc5 Kd3 Kd5 Kc2 Kc4 Kc1 Kc3 Kb1 Kd3 Kb2 Kxe3",
  RR: "h4 h5 d4 d6 c4 Bh3 gxh3 e5 dxe5 Qxh4 Qxd6 Qxh3 Qxf8+ Kxf8 Bxh3 c5 b4 cxb4 a4 Nf6 exf6 gxf6 c5 b6 cxb6 axb6 Bg5 Rxa4 Bxf6 Rh6 Be6 fxe6 Be5 Rg6 Bxb8 Rxg1+ Kd2 Rxb1 Kc2 Rb3 Kxb3 Ra7 Kxb4 Rb7 Bc7 Rxc7 Kb5 Rc6 Kxc6 e5 Kxb6 Kg8 f4 exf4 Kc5 f3 exf3 Kf8 Kd6 Ke8 Ke6 Kd8 Kd6 h4 Ke6 Kc7 Kf5 Kd6 Kg5 Ke5 Kxh4 Kf4 Kh3 Kxf3",
  Q: "h4 g5 hxg5 Nh6 Rxh6 Bxh6 gxh6 Kf8 f4 Kg8 f5 f6 a4 a5 Ra3 Qf8 Rc3 Qxh6 Rxc7 Qxd2+ Kxd2 Ra6 Rxc8+ Kg7 Rxb8 Rxb8 b4 axb4 c4 Rxa4 c5 Kf7 Na3 Rxa3 Bxa3 bxa3 Kc2 e6 fxe6+ Kxe6 c6 dxc6 Kb3 Ke5 Kxa3 Ke4 Kb4 b5 e3 Kxe3 Bxb5 Rxb5+ Kc4 Rd5 Kb3 Kf4 Ka4 Rb5 Nf3 Ra5+ Kxa5 Ke4 Kb6 Kf4 Kxc6 Ke3 Nd2 Kf2 Kd6 Kxg2 Ke6 h6 Kxf6 Kf2 Kg6 Ke3 Kxh6 Kf4 Ne4 Kxe4",
  q: "a4 b5 axb5 Nc6 Rxa7 Nxa7 b6 cxb6 b4 Ba6 b5 Nxb5 c3 Nxc3 Nxc3 Bxe2 Kxe2 Ra4 Qxa4 f6 Qxd7+ Kxd7 Nb5 Kc6 Nd6 Kxd6 Ke3 Kc6 Ba6 b5 Bxb5+ Kxb5 Ke4 Kc6 Kf5 e5 d4 exd4 Ke4 Kd6 Kxd4 Kc7+ Ke3 Kb6 h4 Kc5 Kf3 Kd5 Kg3 Ke4 Bg5 fxg5 hxg5 Kd4 Rxh7 Rxh7 g6 Rh1 Kf3 Rxg1 Kf4 Rxg2 Kf5 Rxg6 Kxg6 Ke4 Kf7 g6 Kxg8 Kf3 Kh7 Kxf2 Kxg6 Bg7 Kxg7",
  R: "a4 c5 e3 b5 axb5 a6 bxa6 Rxa6 Bxa6 Bxa6 c4 Bxc4 Qb3 Bxb3 Na3 Qa5 Nc4 Bxc4 Kd1 Qxd2+ Kxd2 Be2 Nxe2 c4 b4 Nc6 Kc3 Nxb4 Kxb4 c3 Nxc3 f5 Kc5 f4 exf4 d5 Kxd5 h6 Ke5 Rh7 Ke6 g6 f5 gxf5 Kxf5 e6+ Kxe6 Rd7 Bxh6 Nxh6 Kf6 Rf7+ Kg6 Rxf2 Kg5 Rxg2+ Kf4 Rxh2 Rxh2 Ng4 Kxg4 Bh6 Rxh6 Kf7 Rf6+ Kxf6 Kf4 Ke6 Nd5 Kxd5",
};

const fixtures = [
  ["friend", "P", "Kd5 c4+ Ke5 Ke2 Kf6 Kd2 Kg7 Kc1 Kg6 Kb2 Kh6", "b2b3 b2c3"],
  ["neighbor", "p", "Kb3 f5 Kb4 Kf4 Kb5 Kg5 Kb4 Kg6 Kb3 Kf7 Kb4", "f7e6 f7f6 f7g6"],
  ["catch", "p", "Kc2 Kd4 Kd2 Kc5 Kd3 Kb6 Kd4 f5 Kc3 f4 Kd4 Ka7", "d4e4"],
  ["run", "P", "Kd4 Ke2 Kd5 c4+ Ke4 Kd1 Kd4 Kc1 Ke4 Kb2", "e4d4"],
  ["crown", "p", "Kc2 f5 Kd1 f4 Ke1 f3 Kf1 f2 Kg2 Kd3 Kh2 Ke2 Kg2", "f2f1q f2f1r"],
  ["door", "P", "Kb5 c4+ Kb6 c5+ Ka6 c6 Ka7 Ke4 Kb6 c7 Ka7 Kd5 Ka6 Kc6 Ka7", "c7c8r"],
  ["escort", "P", "Kd5 c4+ Ke6 Ke4 Ke7 Kd5 Kd7 c5 Ke7 Kc6 Ke6 Kb6 Kd7 c6+ Kd6 c7 Kd7", "b6b7"],
  ["guide", "p", "Kc2 f5 Kd1 f4 Ke1 f3 Kf1 f2 Kg2", "e3e2"],
  ["ladder", "RR", "Rhb1 Kf4 Kg2 Kg5 Rb5+ Kf6 Ra6+ Kf7 Kh1 Kg7", "a6a7 b5b7"],
  ["wall", "RR", "Rae1 Kf4 Kg2 Kg5 Kf3 Kf5 Ke3 Kg6 Rh2 Kf5 Kd2 Kf6 Rf2+ Kg6 Kc1 Kh5 Kb1 Kg6", "e1g1 f2g2"],
  ["box", "Q", "Kg5 Ke5 Qd4+ Ke6 Kf4 Kf7 Ke3 Kf8 Kd3 Kg8 Kc3 Kh7", "d4f6 d4g1 d4g4"],
  ["close", "Q", "Qe1+ Kf5 Kh5 Kf6 Qe6+ Kg7 Kg5 Kh7 Kf5 Kh8", "f5f6"],
  ["corner", "Q", "Qc1 Ke5 Qg5+ Ke6 Kh7 Kf7 Kh6 Kf8 Kg6 Kg8 Kf6+ Kh8", "g5g7"],
  ["net", "q", "Qc7+ Kf6 Ke1 Kf5 Kd2 Ke4 Kc3 Ke3 Qd6 Ke2 Qh2+ Kd1 Qh4 Kc1 Qh2 Kb1", "h2b2"],
  ["face", "P", "Kd5 c4+ Kd6 Ke2 Ke6 Kd3 Kd6", "d3d4"],
  ["across", "p", "Kb3 f5 Kc4 Kf4 Kc5 Kg5 Kd5 Kf6 Kc6", "f6e6"],
  ["edge", "R", "Kg5 Ke6 Ra6+ Kf7 Ra1 Kg8 Kf6 Kf8", "a1a8"],
  ["side", "R", "Kf3 Ke5 Rb1 Kf5 Rb8 Kg5 Rf8 Kh4 Rb8 Kh3", "b8h8"],
] as const;

describe("SQ-24 AC-01: reachable endings and complete legal answer sets", () => {
  it("covers each unique published layout, with a demonstration then a fresh try", () => {
    expect(boards.map(m => m.id)).toEqual(fixtures.map(([name]) => `endgame-${name}`));
    expect(new Set(boards.map(m => m.fen.split(" ")[0])).size).toBe(18);
    expect(validateEndgames(pack).map(m => m.guided)).toEqual(fixtures.map((_, i) => i % 2 === 0));
  });

  it.each(fixtures)("%s replays from move one and accepts exactly the intended moves", (name, material, suffix, expected) => {
    const game = new Chess();
    for (const san of `${starts[material]} ${suffix}`.split(" ")) {
      expect(game.isGameOver()).toBe(false);
      game.move(san, { strict: true });
    }
    expect(game.fen()).toBe(board(name).fen);
    const turn = endgameTurn(board(name));
    expect(turn.answers.map(m => m.lan).sort()).toEqual(expected.split(" "));
    for (const move of game.moves({ verbose: true })) {
      expect(turn.play(move.lan).outcome).toBe(expected.split(" ").includes(move.lan)
        ? board(name).reply ? "progress" : "completed" : "wrong-answer");
    }
  });

  it.each([
    ["catch", "d4e4", "f4f3", "e4f3"], ["run", "e4d4", "c4c5", "d4c5"],
    ["escort", "b6b7", "d7d6", "c7c8q c7c8r"], ["guide", "e3e2", "g2g3", "f2f1q f2f1r"],
    ["ladder", "b5b7", "g7g8", "a6a8"], ["ladder", "a6a7", "g7g8", "b5b8"],
    ["wall", "e1g1", "g6h6", "f2h2"], ["wall", "f2g2", "g6h6", "e1h1"],
  ])("%s: %s gets one legal reply and hands the turn back", (name, first, reply, answers) => {
    const mission = board(name);
    const game = new Chess(mission.fen);
    const side = game.turn();
    const move = game.move(first);
    expect(game.turn()).not.toBe(side);
    const response = game.move(reply);
    expect(endgameTurn(mission).play(first)).toMatchObject({ move, reply: response, outcome: "progress" });
    const next = endgameTurn(mission, first);
    expect(next.game.fen()).toEqual(game.fen());
    expect(next.game.turn()).toBe(side);
    expect(next.answers.map(m => m.lan).sort()).toEqual(answers.split(" "));
    for (const answer of next.answers) {
      expect(next.play(answer.lan).outcome).toBe("completed");
      if (mission.goal === "ladder") expect(new Chess(answer.after).isCheckmate()).toBe(true);
    }
  });

  it("rejects unsafe steps, king captures, impossible positions and invented replies", () => {
    expect(endgameTurn(board("catch")).play("d4e3").outcome).toBe("illegal-move");
    expect(endgameTurn(board("corner")).play("g5h8").text).toMatch(/never capture/i);
    expect(endgameTurn(board("face")).play("d3d5").outcome).toBe("illegal-move");
    expect(() => validateEndgames([{ ...board("friend"), fen: "8/8/8/8/2P5/2k5/1K6/8 w - - 0 1" }])).toThrow(/check/);
    expect(() => validateEndgames([{ ...board("friend"), fen: board("corner").fen }])).toThrow(/material/i);
    expect(() => validateEndgames([{ ...board("catch"), reply: "a7a6" }])).toThrow(/reply/i);
    expect(() => validateEndgames([{ ...board("catch"), reply: "e4d4" }])).toThrow(/reply/i);
    expect(() => validateEndgames([{ ...board("ladder"), reply: "g7f7" }])).toThrow(/reply/i);
    expect(() => endgameTurn(board("ladder"), "h1h2")).toThrow(/reply/i);
  });

  it("counts legal steps, not just empty squares, and does not reward a shut box", () => {
    const close = endgameTurn(board("close"));
    expect(close.escapes.sort()).toEqual(["g7", "h7"]);
    expect(close.play("f5g6")).toMatchObject({ outcome: "wrong-answer", text: expect.stringMatching(/stalemate/i) });
    expect(close.play("f5f6")).toMatchObject({ outcome: "completed", text: expect.stringContaining("1 safe step") });
    expect(endgameTurn(board("box")).play("d4g7").outcome).toBe("wrong-answer");
  });

  it("does not auto-queen, mistake stalemate for mate, or call promotion a win", () => {
    const crown = endgameTurn(board("crown"));
    expect(crown.play("f2f1").outcome).toBe("illegal-move");
    for (const piece of ["b", "n"]) expect(crown.play(`f2f1${piece}`).text).toMatch(/draw/i);
    for (const piece of ["q", "r"]) expect(crown.play(`f2f1${piece}`).text).not.toMatch(/win|won/i);
    expect(endgameTurn(board("escort")).play("c7c8q").text).toMatch(/take/i);
    expect(endgameTurn(board("door")).play("c7c8q").text).toMatch(/stalemate.*draw/i);
    const corner = endgameTurn(board("corner"));
    expect(corner.play("g5g6").text).toMatch(/stalemate.*draw/i);
    expect(corner.play("g5g7").text).toMatch(/checkmate.*win/i);
    expect(corner.play("g5h6").outcome).toBe("wrong-answer");
  });
});
