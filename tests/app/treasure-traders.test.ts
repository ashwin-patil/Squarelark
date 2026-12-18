import { describe, expect, it } from "vitest";
import authored from "../../content/treasure-traders.json";
import { evaluateTreasureCapture, treasureAnswers, treasureCatalog, validateTreasurePack } from "../../src/treasureTraders";

const expectedAnswers = {
  "treasure-match-pawn": ["1"],
  "treasure-match-minors": ["3"],
  "treasure-match-rook": ["5"],
  "treasure-match-queen": ["9"],
  "treasure-match-king": ["priceless"],
  "treasure-balance-minors": ["left"],
  "treasure-balance-rook": ["same"],
  "treasure-free-blocked": ["a2a5"],
  "treasure-free-pinned": ["c4d5"],
  "treasure-free-black": ["c5d4"],
  "treasure-free-choices": ["a2a5", "f3e5"],
  "treasure-poison-rook": ["a2a5"],
  "treasure-poison-queen": ["d2d5"],
  "treasure-poison-black": ["c5d4"],
  "treasure-deal-minors": ["even"],
  "treasure-deal-rooks": ["even"],
  "treasure-deal-pawn": ["gain"],
  "treasure-deal-black": ["gain"],
};

describe("Treasure Traders AC-01", () => {
  it("keeps static value cards separate from legal-board objectives and solves the original pack", () => {
    const pack = treasureCatalog;
    expect(Object.fromEntries(pack.map(example => [example.id, treasureAnswers(example).toSorted()]))).toEqual(expectedAnswers);
    const firstBoard = pack.findIndex(example => "fen" in example);
    expect(firstBoard).toBe(7);
    expect(pack.slice(firstBoard).every(example => "fen" in example)).toBe(true);
    expect(pack.slice(firstBoard, firstBoard + 2).every(example => example.guided)).toBe(true);
    expect(pack.at(-1)?.guided).toBe(false);
  });

  it.each([
    ["blocked rook", "r6k/p7/8/p7/8/8/R7/7K w - - 0 1", "a2a5", "gain", []],
    ["pinned knight", "4k3/4n3/8/3p4/2B5/8/8/4R2K w - - 0 1", "c4d5", "gain", []],
    ["black capture", "6k1/8/8/2b5/3P1P1R/8/8/7K b - - 0 1", "c5d4", "gain", []],
    ["hanging queen", "7k/8/8/4q3/8/5N2/8/7K w - - 0 1", "f3e5", "gain", []],
    ["poisoned bishop", "7k/8/1p6/b7/8/8/R7/7K w - - 0 1", "a2a5", "loss", ["b6a5"]],
    ["two legal replies", "7k/8/2p1p3/3r4/8/8/3Q4/7K w - - 0 1", "d2d5", "loss", ["c6d5", "e6d5"]],
    ["equal minor pieces", "7k/8/4p3/3n4/2B5/8/8/7K w - - 0 1", "c4d5", "even", ["e6d5"]],
    ["winning despite a reply", "7k/8/4p3/3r4/2P5/8/8/7K w - - 0 1", "c4d5", "gain", ["e6d5"]],
    ["legal king reply", "8/4k3/3p4/8/8/8/3R4/7K w - - 0 1", "d2d6", "loss", ["e7d6"]],
    ["king reply into attack", "8/4k3/3p4/2B5/8/8/3R4/7K w - - 0 1", "d2d6", "gain", []],
  ] as const)("shows only actual legal replies: %s", (_label, fen, move, result, replies) => {
    const exchange = evaluateTreasureCapture(fen, move);
    expect(exchange.result).toBe(result);
    expect(exchange.replies.map(reply => reply.from + reply.to).toSorted()).toEqual(replies);
    expect(exchange.replies.every(reply => reply.before === exchange.capture.after)).toBe(true);
  });

  it("rejects illegal illustration moves and invalid teaching cards", () => {
    expect(() => evaluateTreasureCapture("7k/8/8/8/8/8/R7/7K w - - 0 1", "a2a5")).toThrow(/legal capture/i);
    expect(() => evaluateTreasureCapture("k3r3/8/8/8/8/8/3pR3/4K3 w - - 0 1", "e2d2")).toThrow(/legal capture/i);
    expect(() => evaluateTreasureCapture("7k/6P1/8/8/8/8/8/7K w - - 0 1", "g7h8")).toThrow(/king in check/i);
    expect(() => validateTreasurePack([{ ...authored[6], left: ["king"] }])).toThrow();
    const deal = {
      id: "treasure-open-line", title: "Not finished", instruction: "Look at the exchange.", hint: "Look again.",
      guided: false, kind: "good-deal", fen: "7k/8/4p3/3r4/2P5/8/8/3R3K w - - 0 1", capture: "c4d5",
    };
    expect(() => validateTreasurePack([deal])).toThrow(/continues/i);
  });
});
