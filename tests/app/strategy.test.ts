import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import raw from "../../content/strategy.json";
import { strategyLines, strategyResult, validateStrategyPack } from "../../src/strategy";

describe("SQ-23 AC-01: compare two legal plans", () => {
  it("authors two different boards per idea, each with two legal one-reply previews", () => {
    const pack = validateStrategyPack(raw);
    expect(pack).toHaveLength(18);
    expect(new Set(pack.map(board => board.fen)).size).toBe(pack.length);
    for (const board of pack) {
      expect(pack.filter(other => other.idea === board.idea).map(other => other.role)).toEqual(["compare", "apply"]);
      for (const { move, reply } of strategyLines(board)) {
        const game = new Chess(board.fen);
        expect(game.move(move.lan).lan).toBe(move.lan);
        expect(game.move(reply.lan).lan).toBe(reply.lan);
      }
    }
  });

  it("counts legal knight moves, not blocked squares or a piece already taken", () => {
    const pack = validateStrategyPack(raw);
    const [center, rim] = pack.filter(board => board.idea === "knight-room");
    expect(strategyLines(center).map(line => line.observed)).toEqual([7, 3]);
    expect(strategyLines(rim).map(line => line.observed)).toEqual([0, 4]);
    expect(strategyResult(rim, 0).outcome).toBe("wrong-answer");
    expect(strategyResult(rim, 1).outcome).toBe("completed");
  });

  it("counts the newly opened bishop path and checks all immediate captures on a bishop", () => {
    const pack = validateStrategyPack(raw);
    const [bishop] = pack.filter(board => board.idea === "bishop-room");
    const [safe] = pack.filter(board => board.idea === "protect-a-friend");
    expect(strategyLines(bishop).map(line => line.observed)).toEqual([0, 5]);
    const [grab, retreat] = strategyLines(safe);
    expect(grab.reply).toMatchObject({ lan: "e8f7", captured: "b" });
    expect([grab.observed, retreat.observed]).toEqual([0, 1]);
  });

  it("accepts either reasonable improvement when no objective chooses between them", () => {
    const [board] = validateStrategyPack(raw).filter(board => board.idea === "find-a-job");
    expect(strategyResult(board, 0)).toMatchObject({ outcome: "completed", text: board.plans[0].explanation });
    expect(strategyResult(board, 1)).toMatchObject({ outcome: "completed", text: board.plans[1].explanation });
  });

  it("rejects an illegal reply and an indistinguishable transfer", () => {
    const pack = validateStrategyPack(raw);
    const [board] = pack;
    const illegal = structuredClone(pack);
    illegal[0].plans[0].reply = "h8h6";
    expect(() => validateStrategyPack(illegal)).toThrow(`${board.id}: illegal reply`);
    const duplicate = structuredClone(pack);
    duplicate[1] = { ...board, id: duplicate[1].id, role: "apply" };
    expect(() => validateStrategyPack(duplicate)).toThrow("different layout");
  });
});
