import { describe, expect, it } from "vitest";
import pack from "../../content/movement-fluency.json";
import { curriculum } from "../../src/curriculumMap";
import { dailyCatalog, initialPosition, isGuided, missionById, missionSkills, worldDefinitionFor } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { retainHelp, validateState } from "../../src/learning";
import { planPractice } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { explorer, play, returning, visit } from "../fixtures/recall";

describe("SQ-17: world, evidence and recall integration", () => {
  it("makes every board replayable in its piece world without adding stops to the saved journeys or Daily adventure", () => {
    const fixedRoutes = [...classicStops, ...journeyStops, ...dailyCatalog].map(stop => stop.id);
    for (const board of pack) {
      const m = missionById(board.id);
      expect(worldDefinitionFor(m).activities, board.id).toContain(m);
      expect(worldDefinitionFor(m).id).toBe(worldDefinitionFor(missionById(`move-${board.piece}-01`)).id);
      expect(fixedRoutes).not.toContain(board.id);
      expect(missionSkills(m)).toEqual([`movement-${board.piece}`]);
      expect(isGuided(m)).toBe(board.stage === "copy");
      expect(curriculum.lookup({ activityId: board.id, contentVersion: 1 })).toMatchObject({
        conceptId: `movement.${board.piece}`, side: board.side,
        stage: board.stage === "copy" ? "introduce" : board.stage === "choose" ? "practice" : "apply",
      });
    }
    expect(initialPosition(missionById("fluency-pawn-capture"))).toMatchObject({
      actor: "e7", turn: "black", pieces: expect.arrayContaining([{ square: "e7", type: "pawn", color: "black" }]),
    });
    expect(initialPosition(missionById("fluency-queen-shared-footprints")).pieces).toEqual([]);
  });

  it("retains help on a miss and an accepted revision, deduplicates replayed events, and offers unassisted recall under the piece concept", () => {
    const id = "fluency-pawn-capture";
    let state = explorer();
    const profileId = state.profiles[0].id;
    state = retainHelp(state, profileId, id, "hinted");
    state = play(state, id, visit, { outcome: "wrong-answer", id: "miss" });
    state = play(state, id, visit, { id: "solve" });
    state = play(state, id, visit, { id: "solve" });
    const [profile] = validateState(state).profiles;
    expect(profile.completed[id]).toBe("hinted");
    expect(profile.history.filter(event => event.activityId === id).map(event => [event.id, event.assistance, event.skills])).toEqual([
      ["miss", "hinted", ["movement-pawn"]], ["solve", "hinted", ["movement-pawn"]],
    ]);
    const recall = recallFor(profile, returning);
    expect(recall.concepts[0]).toMatchObject({ conceptId: "movement.pawn", level: "Learning" });
    expect(recall.queue[0]).toMatchObject({ conceptId: "movement.pawn" });
    expect(recall.queue[0].activityId).not.toBe("fluency-pawn-copy");
    const scope = { kind: "skill", id: "movement.pawn" } as const;
    expect(planPractice(profile, returning, "big", scope).activityIds).toContain(id);
    expect(planPractice(explorer().profiles[0], returning, "big", scope).activityIds).not.toContain(id);
  });

  it("links a fresh crowded transfer solve to its independent predecessor, not to the guided copy", () => {
    const copied = play(explorer(), "fluency-knight-copy", visit, { id: "copy" });
    const independentlyChosen = play(copied, "fluency-knight-over-neighbors", visit, { id: "choose" });
    const transferred = play(independentlyChosen, "fluency-knight-two-jumps", returning, { id: "transfer" });
    const [profile] = validateState(transferred).profiles;
    expect(profile.completed["fluency-knight-copy"]).toBe("demonstrated");
    expect(recallFor(profile, returning).concepts[0].evidence.transfer).toEqual({ source: "choose", target: "transfer" });
  });
});
