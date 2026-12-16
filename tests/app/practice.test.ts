import { describe, expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { missionById, worldDefinitionFor } from "../../src/engine";
import { beginVision, ensureAdventure, retainHelp } from "../../src/learning";
import { currentPracticeActivity, planPractice } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { explorer, play, returning, visit } from "../fixtures/recall";

const lookup = (activityId: string) => curriculum.lookup({ activityId, contentVersion: 1 });
const worlds = (ids: string[]) => ids.map(id => worldDefinitionFor(missionById(id)).id);

describe("SQ-12 AC-01: untimed practice", () => {
  it("uses a recent bishop-route retry, picks different boards, and ends with an easier bishop activity", () => {
    const state = play(explorer(), "bishop-03", visit, { outcome: "illegal-move" });
    const before = structuredClone(state);
    const profile = state.profiles[0];
    expect(recallFor(profile, visit).queue).toEqual([]);
    const set = planPractice(profile, visit, "quick");
    expect(set.suggestion).toEqual({
      kind: "difficulty", conceptId: "movement.bishop-route", label: "Help Benny find a diagonal.",
    });
    expect(set.activityIds).toHaveLength(5);
    const [first, second] = set.activityIds.map(missionById);
    if (first.kind !== "bishop" || second.kind !== "bishop") throw new Error("Expected two bishop routes");
    expect(first.id).not.toBe("bishop-03");
    expect(first.from).not.toBe(second.from);
    expect(new Set(worlds(set.activityIds))).toEqual(new Set(["lines"]));
    expect(lookup(set.activityIds.at(-1)!).difficulty).toBe("introductory");
    expect(state).toEqual(before);
  });

  it("uses the scheduler's due exercise, not harmless progress as a mistake", () => {
    const state = play(play(explorer(), "rook-01"), "bishop-03", visit, { outcome: "progress" });
    const profile = state.profiles[0];
    const [due] = recallFor(profile, returning).queue;
    const set = planPractice(profile, returning, "quick");
    expect(due.conceptId).toBe("movement.rook-route");
    expect(set.suggestion).toMatchObject({ kind: "recall", conceptId: due.conceptId });
    expect(set.activityIds[0]).toBe(due.activityId);
  });

  it("offers varied support after an assisted miss without making it due recall", () => {
    const helped = explorer();
    const state = play(helped, "bishop-03", visit, { outcome: "illegal-move", assistance: "hinted" });
    const profile = state.profiles[0];
    expect(recallFor(profile, visit).queue).toEqual([]);
    const plan = planPractice(profile, visit, "quick");
    expect(plan.suggestion).toMatchObject({ kind: "difficulty", conceptId: "movement.bishop-route" });
    expect(new Set(plan.activityIds.slice(0, 2)).size).toBe(2);
    expect(plan.activityIds.slice(0, 2).map(lookup).every(item => item.conceptId === "movement.bishop-route")).toBe(true);
    expect(plan.activityIds.slice(0, 2)).not.toContain("bishop-03");
    const solved = play(state, "bishop-02", visit, { assistance: "hinted" }).profiles[0];
    expect(planPractice(solved, visit, "quick").suggestion.kind).toBe("starter");
  });

  it.each(["progress", "completed"] as const)("does not mistake hinted %s for recent difficulty", outcome => {
    const state = play(explorer(), "bishop-03", visit, { outcome, assistance: "hinted" });
    expect(planPractice(state.profiles[0], visit, "quick").suggestion.kind).toBe("starter");
  });

  it("keeps a same-visit knight miss after a guided sibling without offering early recall", () => {
    let state = play(explorer(), "move-knight-02", visit, { outcome: "bad-trace" });
    state = play(state, "move-knight-01");
    const profile = state.profiles[0];
    expect(recallFor(profile, visit).queue).toEqual([]);
    const plan = planPractice(profile, visit, "quick");
    expect(plan.suggestion).toMatchObject({ kind: "difficulty", conceptId: "movement.knight" });
    expect(lookup(plan.activityIds[0]).conceptId).toBe("movement.knight");
    expect(plan.activityIds[0]).not.toBe("move-knight-02");
  });

  it.each(["quick", "big"] as const)("names an activity actually included in the %s rook set", size => {
    const profile = play(explorer(), "rook-03", visit, { outcome: "illegal-move" }).profiles[0];
    const plan = planPractice(profile, visit, size);
    expect(plan.activityIds).not.toContain("rook-03");
    expect(plan.suggestion).toMatchObject({
      kind: "difficulty", conceptId: "movement.rook-route", label: `Try ${missionById(plan.activityIds[0]).title}.`,
    });
  });

  it.each([["quick", 5], ["big", 9]] as const)("offers a safe %s starter without inventing a deficit", (size, count) => {
    const { activityIds, suggestion } = planPractice(explorer().profiles[0], visit, size);
    expect(activityIds).toHaveLength(count);
    expect(new Set(activityIds).size).toBe(count);
    expect(new Set(worlds(activityIds))).toEqual(new Set(["playground"]));
    expect(suggestion).toMatchObject({ kind: "starter" });
    expect(lookup(activityIds[0]).difficulty).toBe("introductory");
    expect(activityIds.map(lookup).every(item => item.difficulty !== "challenge" && item.mode === "world")).toBe(true);
  });

  it("honors manual world, piece and skill scopes, even when the pool runs short", () => {
    const profile = play(explorer(), "bishop-03", visit, { outcome: "illegal-move" }).profiles[0];
    const world = planPractice(profile, returning, "big", { kind: "world", id: "jumps" });
    expect(world.activityIds).toHaveLength(9);
    expect(new Set(worlds(world.activityIds))).toEqual(new Set(["jumps"]));
    const piece = planPractice(profile, returning, "quick", { kind: "piece", id: "bishop" });
    expect(piece.activityIds).toHaveLength(5);
    expect(piece.activityIds.map(lookup).every(item => item.conceptId.includes("bishop"))).toBe(true);
    for (const size of ["quick", "big"] as const) {
      const sparse = planPractice(profile, returning, size, { kind: "skill", id: "movement.pawn" });
      expect(sparse.suggestion).toMatchObject({ kind: "manual" });
      expect(sparse.activityIds).toHaveLength(4);
      expect(new Set(sparse.activityIds).size).toBe(4);
      expect(sparse.activityIds.map(lookup).every(item => item.conceptId === "movement.pawn")).toBe(true);
    }
  });

  it("keeps a finite between-activity checkpoint and lets the existing help contract retain hinted evidence", () => {
    let state = explorer();
    const id = state.activeId!;
    state = beginVision(ensureAdventure(state, id, visit.today), id);
    const { adventure, vision, journey } = structuredClone(state.profiles[0]);
    const set = planPractice(state.profiles[0], visit, "quick", { kind: "skill", id: "movement.bishop" });
    const cursor = 0;
    const first = currentPracticeActivity(set, cursor)!;
    state = retainHelp(state, state.activeId!, first, "hinted");
    state = play(state, first, visit, { outcome: "bad-trace" });
    expect(currentPracticeActivity(set, cursor)).toBe(first);
    state = play(state, first);
    expect(state.profiles[0].history.at(-1)).toMatchObject({ assistance: "hinted", outcome: "completed" });
    expect(state.profiles[0]).toMatchObject({ adventure, vision, journey });
    // Leaving and returning does not have to regenerate the selection or advance its cursor.
    const checkpoint = structuredClone({ set, cursor: cursor + 1 });
    expect(currentPracticeActivity(checkpoint.set, checkpoint.cursor)).toBe(set.activityIds[1]);
    expect(currentPracticeActivity(set, set.activityIds.length)).toBeUndefined();
  });
});
