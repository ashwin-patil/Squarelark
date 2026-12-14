import { describe, expect, it } from "vitest";
import { activities, canJump, isDark, squares, validateActivities } from "../../src/game";

describe("first adventure content", () => {
  it("introduces recognition and coordinates before at least six valid knight activities", () => {
    expect(activities.slice(0, 2).map(({ kind }) => kind)).toEqual(["piece", "coordinate"]);
    expect(activities.filter(({ kind }) => kind === "knight").length).toBeGreaterThanOrEqual(6);
  });

  it("rejects an unreachable objective, extra valid answer, overlap, and duplicate identity", () => {
    const knight = activities.find((mission) => mission.kind === "knight")!;
    expect(() => validateActivities([{ ...knight, target: "h8" }])).toThrow("one reachable pawn");
    expect(() => validateActivities([{ ...knight, decoys: ["c6"] }])).toThrow("one reachable pawn");
    expect(() => validateActivities([{ ...knight, decoys: [knight.from] }])).toThrow("overlapping");
    expect(() => validateActivities([knight, knight])).toThrow("Duplicate activity");
  });

  it("rejects a missing piece choice and invalid coordinates", () => {
    expect(() => validateActivities([{ ...activities[0], choices: ["king", "queen"] }])).toThrow("Invalid piece choices");
    expect(() => validateActivities([{ ...activities[1], target: "j4" }])).toThrow();
  });

  it("orients the board for White and finds the only two legal jumps from a corner", () => {
    expect(new Set(squares).size).toBe(64);
    expect([squares[0], squares[7], squares[56], squares[63]]).toEqual(["a8", "h8", "a1", "h1"]);
    expect([isDark("a8"), isDark("h8"), isDark("a1"), isDark("h1")]).toEqual([false, true, true, false]);
    expect(squares.filter((target) => canJump("a1", target))).toEqual(["b3", "c2"]);
  });
});
