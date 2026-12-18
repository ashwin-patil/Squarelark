import { describe, expect, it } from "vitest";
import { act, coaching, opponentTurn, startGame, type Match } from "../../src/fullChess";
import { selectMove } from "../../src/localOpponent";

const setup = { stage: 9, side: "white", level: "friendly", generation: 1 } as const;
const play = (match: Match, code: string) => act(match, { type: "move", code });
function line(match: Match, codes: string) {
  for (const code of codes.split(" ")) {
    const turn = opponentTurn(match);
    const next = turn ? act(match, { type: "reply", ...turn, code }) : play(match, code);
    expect(next.history.at(-1)?.lan).toBe(code);
    expect(next.history).toHaveLength(match.history.length + 1);
    match = next;
  }
  return match;
}

describe("SQ-27 AC-02: standard chess, independent of the bounded League drills", () => {
  it("accepts only the side to play and legal check escapes; no king capture or play after mate", () => {
    const black = startGame({ ...setup, side: "black" });
    expect(play(black, "e2e4")).toBe(black);
    const checked = line(black, "e2e4 d7d5 f1b5");
    expect(checked.check).toBe(true);
    expect(play(checked, "a7a6")).toBe(checked);
    expect(play(checked, "c7c6").check).toBe(false);
    expect(play(checked, "b8c6").check).toBe(false);
    const mate = line(startGame(setup), "f2f3 e7e5 g2g4 d8h4");
    expect(mate.result).toMatch(/Checkmate.*Black wins/);
    expect(play(mate, "e1e2")).toBe(mate);
    expect(opponentTurn(mate)).toBeUndefined();
    expect(mate.position.pieces.filter(p => p.type === "king")).toHaveLength(2);
  });

  it("castles both colors with both pieces; cannot cross attack or recover lost rights", () => {
    const start = startGame(setup, "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const castled = line(start, "e1g1 e8c8");
    expect(castled.history.at(-1)?.after.split(" ")[0]).toBe("2kr3r/8/8/8/8/8/8/R4RK1");
    const attacked = startGame(setup, "4kr2/8/8/8/8/8/8/4K2R w K - 0 1");
    expect(play(attacked, "e1g1")).toBe(attacked);
    const loop = "h1h2 h8h7 h2h1 h7h8";
    const returned = line(start, `${loop} ${loop}`);
    expect(returned.result).toBeUndefined();
    expect(play(returned, "e1g1")).toBe(returned);
    const whiteMoved = line(returned, "h1h2");
    expect(whiteMoved.result).toBeUndefined(); // Black still had kingside rights on the first pass.
    expect(line(whiteMoved, "h8h7").result).toMatch(/claim.*repetition/i);
  });

  it("en passant expires after one reply and distinguishes otherwise identical boards", () => {
    const match = line(startGame(setup), "e2e4 a7a6 e4e5 d7d5");
    expect(play(match, "e5d6").position.pieces.some(p => p.square === "d5")).toBe(false);
    const loop = "g1f3 g8f6 f3g1 f6g8";
    const returned = line(match, `${loop} ${loop}`);
    expect(returned.result).toBeUndefined();
    expect(play(returned, "e5d6")).toBe(returned);
    expect(line(returned, "g1f3").result).toMatch(/claim.*repetition/i);
    const black = line(startGame({ ...setup, side: "black" }), "a2a3 e7e5 a3a4 e5e4 d2d4 e4d3");
    expect(black.position.pieces.some(p => p.square === "d4")).toBe(false);
  });

  it("a pinned pawn with no legal en passant capture does not break repetition", () => {
    const pinned = startGame(setup, "4r1nk/3p4/8/4P3/8/8/8/4K1N1 b - - 0 1");
    const first = line(pinned, "d7d5");
    expect(play(first, "e5d6")).toBe(first);
    const loop = "g1f3 g8f6 f3g1 f6g8";
    expect(line(first, `${loop} ${loop}`).result).toMatch(/repetition/i);
  });

  it("offers all promotions, keeps the choice through pause, and continues after promotion", () => {
    const match = startGame(setup, "7k/P7/8/8/8/8/6p1/2K5 w - - 0 1");
    const choice = play(match, "a7a8");
    expect(choice.promotion).toBe("a7a8");
    const paused = act(choice, { type: "pause" });
    expect(play(paused, "a7a8q")).toBe(paused);
    const resumed = act(paused, { type: "resume" });
    for (const piece of ["q", "r", "b", "n"]) {
      const promoted = play(resumed, `a7a8${piece}`);
      expect(promoted.history[0].promotion).toBe(piece);
      expect(opponentTurn(promoted)).toBeDefined();
    }
    expect(line(act(choice, { type: "cancelPromotion" }), "a7a8n g2g1r").history[1].promotion).toBe("r");
  });

  describe("voluntary guidance", () => {
    it("does not warn about an impossible capture by an absolutely pinned knight", () => {
      const guided = startGame({ ...setup, stage: 8 });
      const pinned = line(guided, "e2e4 d7d5 f1b5 b8c6 e4e5 d5d4");
      expect(coaching(pinned).text).toMatch(/Protect your king/);
    });

    it("responds to check and attacked pieces before giving opening ideas", () => {
      const guided = startGame({ ...setup, stage: 8, side: "black" });
      expect(coaching(line(guided, "e2e4")).text).toMatch(/center/);
      expect(coaching(line(guided, "e2e4 d7d5 e4e5")).text).toMatch(/knight|bishop/);
      expect(coaching(line(guided, "e2e4 d7d5 f1b5")).text).toMatch(/check/);
      expect(coaching(line(guided, "e2e4 d7d5 e4d5 d8d5 b1c3")).text).toMatch(/queen on d5/);
    });

    it("keeps the position on switching; only showing help marks an optional game assisted", () => {
      const match = line(startGame({ ...setup, stage: 10 }), "e2e4 d7d5 e4d5 d8d5");
      expect(act(match, { type: "help", show: "move" })).toBe(match);
      expect(coaching(match).example).toBeUndefined();
      const switched = act(match, { type: "switch" });
      expect(switched.history).toEqual(match.history);
      expect(switched.assisted).toBe(false);
      const change = act(switched, { type: "help", show: "change" });
      expect(coaching(change).text).toMatch(/took.*pawn/);
      expect(change.assisted).toBe(true);
      const hint = act(switched, { type: "help", show: "move" });
      expect(hint.moves).toContain(coaching(hint).example);
      expect(hint.history).toHaveLength(4);
      const next = play(hint, "b1c3");
      expect(next.assisted).toBe(true);
      expect(coaching(next).example).toBeUndefined();
    });
  });

  it("stops for actual stalemate and insufficient material, with mate before 50 moves", () => {
    const near = startGame(setup, "7k/5K2/1p4P1/8/8/8/8/1R6 w - - 99 42");
    expect(play(near, "b1h1").result).toMatch(/Checkmate.*White wins/);
    expect(play(near, "b1b5").result).toMatch(/Stalemate/);
    expect(play(near, "b1a1").result).toMatch(/claim.*50/i);
    expect(play(near, "g6g7").result).toBeUndefined();
    const capture = startGame(setup, "7k/8/1p6/8/8/8/8/1R2K3 w - - 99 42");
    expect(play(capture, "b1b6").result).toBeUndefined();
    const last = startGame(setup, "7k/8/8/8/8/8/2r5/1K6 w - - 0 1");
    expect(play(last, "b1c2").result).toMatch(/not enough/i);
  });

  it("rejects stale, duplicate, wrong-side, illegal and interrupted replies", () => {
    const waiting = play(startGame(setup), "e2e4");
    const reply = { type: "reply", ...opponentTurn(waiting)!, code: "e7e5" } as const;
    for (const wrong of [{ generation: 2 }, { revision: 0 }, { side: "white" } as const]) {
      expect(act(waiting, { ...reply, ...wrong })).toBe(waiting);
    }
    const failed = act(waiting, { ...reply, code: "e7e4" });
    expect(failed.failed).toBe(true);
    expect(opponentTurn(failed)).toBeUndefined();
    for (const blocked of [failed, act(waiting, { type: "pause" }), act(waiting, { type: "leave" })]) {
      expect(act(blocked, reply)).toBe(blocked);
      const back = act(blocked, { type: blocked.failed ? "retry" : blocked.leaving ? "stay" : "resume" });
      expect(act(back, reply)).toBe(back);
      expect(line(back, "e7e5").history).toHaveLength(2);
    }
    const next = act(waiting, reply);
    expect(act(next, reply)).toBe(next);
    const following = play(next, "g1f3");
    expect(act(following, reply)).toBe(following);
  });

  it.each(["white", "black"] as const)("offers a stop exactly after four %s turns, not a win", side => {
    const moves = "a2a3 a7a6 b2b3 b7b6 c2c3 c7c6 d2d3";
    const stop = line(startGame({ ...setup, stage: 8, side }), side === "white" ? moves : `${moves} d7d6`);
    expect(stop.openingStop).toBe(true);
    expect(stop.result).toBeUndefined();
    expect(stop.assisted).toBe(true);
    expect(opponentTurn(stop)).toBeUndefined();
    const next = line(act(stop, { type: "continue" }), side === "white" ? "d7d6 e2e3" : "e2e3 e7e6");
    expect(next.openingStop).toBe(false);
    expect(next.assisted).toBe(true);
  });
});

describe("SQ-27 AC-02: local opponent", () => {
  it("develops reproducibly and uses a legal fallback on budget expiry", () => {
    const moves = startGame(setup).moves;
    expect(selectMove(moves, "friendly")).toMatch(/^(d2d4|e2e4|b1c3|g1f3)$/);
    expect(selectMove([...moves].reverse(), "friendly")).toBe(selectMove(moves, "friendly"));
    let time = 0;
    expect(selectMove(moves, "think", () => time += 500)).toBe(selectMove(moves, "friendly"));
    expect(time).toBe(1000);
  });

  it("Think ahead finds mate and avoids dropping a queen to an immediate legal recapture", () => {
    const mate = line(startGame(setup), "f2f3 e7e5 g2g4");
    expect(selectMove(mate.moves, "think")).toBe("d8h4");
    const trap = startGame(setup, "4k3/8/4p3/3r4/8/8/8/3QK3 w - - 0 1");
    expect(selectMove(trap.moves, "friendly")).toBe("d1d5");
    expect(selectMove(trap.moves, "think")).not.toBe("d1d5");
  });
});
