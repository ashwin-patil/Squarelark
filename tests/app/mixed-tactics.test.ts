import { describe, expect, it } from "vitest";
import { catalog } from "../../src/engine";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleSetFor } from "../../src/dailyPuzzles";
import { recallFor } from "../../src/recall";
import { explorer, play, returning } from "../fixtures/recall";

describe("SQ-21: recognizing a relationship is not solving a new board", () => {
  it("rejects the tempting fork when a bishop can take the knight", async () => {
    const { mixedResult } = await import("../../src/mixedTactics");
    const fork = { goal: "gain", fen: "r3k3/8/8/3N4/8/8/8/7K w - - 0 1" } as const;
    expect(mixedResult(fork, "d5c7").outcome).toBe("completed");
    expect(mixedResult({ ...fork, fen: "rb2k3/8/8/3N4/8/8/8/7K w - - 0 1" }, "d5c7"))
      .toMatchObject({ outcome: "wrong-answer", text: expect.stringMatching(/b8.*c7/) });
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
