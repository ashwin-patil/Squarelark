import { expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { catalog, dailyCatalog, missionSkills, worldDefinitionFor } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { exportBackup, importBackup, retainHelp } from "../../src/learning";
import { recallFor } from "../../src/recall";
import { explorer, play, returning } from "../fixtures/recall";

it("SQ-24 AC-02: opens a guided pawn ending and its new layout in Endgame Valley", () => {
  const boards = catalog.filter(m => m.id.startsWith("endgame-"));
  expect(boards.slice(0, 2)).toMatchObject([
    { id: "endgame-friend", guided: true },
    { id: "endgame-neighbor", guided: false },
  ]);
  expect(boards).toHaveLength(18);
  for (const board of boards) {
    expect(worldDefinitionFor(board).id).toBe("endgame");
    const item = curriculum.lookup({ activityId: board.id, contentVersion: 1 });
    expect(item).toMatchObject({ mode: "world", worldId: "endgame", conceptId: expect.stringMatching(/^endgame\./) });
    expect(missionSkills(board)).toEqual([item.conceptId.replace(".", "-")]);
    expect([...dailyCatalog, ...dailyPuzzleCatalog, ...classicStops, ...journeyStops].some(m => m.id === board.id)).toBe(false);
    if (item.variant.kind === "guided") {
      const [profile] = play(explorer(), board.id).profiles;
      const [offer] = recallFor(profile, returning).queue;
      expect(offer.conceptId).toBe(item.conceptId);
      expect(curriculum.lookup({ activityId: offer.activityId, contentVersion: 1 }).variant.kind).toBe("example");
    }
  }
});

it("SQ-24 AC-02: partial turns are practice, not solves; recall offers a changed board", () => {
  const state = explorer();
  const partial = play(state, "endgame-catch", undefined, { outcome: "progress" });
  expect(partial.profiles[0].completed).toEqual({});
  expect(partial.profiles[0].history[0]).toMatchObject({ outcome: "practice", diagnostic: "progress", assistance: "demonstrated" });
  expect(() => play(state, "endgame-crown", undefined, { outcome: "progress" })).toThrow(/diagnostic/);
  const finished = play(partial, "endgame-catch");
  expect(recallFor(finished.profiles[0], returning).queue[0]).toMatchObject({ activityId: "endgame-run" });
  const helped = retainHelp(finished, state.activeId!, "endgame-run", "hinted");
  const miss = play(helped, "endgame-run", returning, { outcome: "illegal-move" });
  const restored = importBackup(exportBackup(miss), miss.revision);
  const stepped = play(restored, "endgame-run", returning, { outcome: "progress" });
  const [profile] = play(stepped, "endgame-run", returning).profiles;
  expect(profile.completed).toEqual({ "endgame-catch": "demonstrated", "endgame-run": "hinted" });
  expect(profile.history.slice(-3).map(e => [e.diagnostic, e.assistance])).toEqual([
    ["illegal-move", "hinted"], ["progress", "hinted"], ["solved", "hinted"],
  ]);
  expect(profile.journey).toEqual(state.profiles[0].journey);
  expect(profile.badges).toEqual([]);
});
