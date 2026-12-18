import { expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { catalog, dailyCatalog, missionSkills, worldDefinitionFor } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { exportBackup, importBackup, retainHelp } from "../../src/learning";
import { recallFor } from "../../src/recall";
import { strategyResult } from "../../src/strategy";
import { explorer, play, returning, visit } from "../fixtures/recall";

it("SQ-23 AC-02: each comparison points to its own unguided layout and stays outside Journey and Daily", () => {
  const boards = catalog.filter(m => m.kind === "strategy");
  expect(boards).toHaveLength(18);
  expect(boards.filter(m => worldDefinitionFor(m).id === "thinking")).toHaveLength(6);
  expect(boards.filter(m => worldDefinitionFor(m).id === "strategy")).toHaveLength(12);
  for (const board of boards) {
    const item = curriculum.lookup({ activityId: board.id, contentVersion: 1 });
    expect(item).toMatchObject({ mode: "world", worldId: worldDefinitionFor(board).id, conceptId: `strategy.${board.idea}` });
    expect(missionSkills(board)).toEqual([`strategy-${board.idea}`]);
    expect([...dailyCatalog, ...dailyPuzzleCatalog, ...classicStops, ...journeyStops].some(m => m.id === board.id)).toBe(false);
    if (board.role === "compare") {
      expect(item.variant.kind).toBe("guided");
      const [learner] = play(explorer(), board.id).profiles;
      const [revisit] = recallFor(learner, returning).queue;
      const target = curriculum.lookup(revisit);
      expect(target).toMatchObject({
        activityId: `${board.id}-apply`, conceptId: item.conceptId, worldId: item.worldId,
        stage: "apply", variant: { kind: "example" },
      });
    }
  }
});

it("SQ-23 AC-02: a shown reply stays assisted after leaving, backup and return", () => {
  const state = explorer();
  const compared = play(state, "strategy-knight-room");
  const previewed = retainHelp(compared, state.activeId!, "strategy-knight-room-apply", "demonstrated");
  const restored = importBackup(exportBackup(previewed), previewed.revision);
  const [learner] = play(restored, "strategy-knight-room-apply", returning).profiles;
  expect(learner.completed).toEqual({ "strategy-knight-room": "demonstrated", "strategy-knight-room-apply": "demonstrated" });
  expect(learner.journey).toEqual(state.profiles[0].journey);
  expect(learner.badges).toEqual([]);
});

it("SQ-23 AC-02: the due helper board only awards independent credit for a move that frees the bishop", () => {
  const compared = play(explorer(), "strategy-find-a-job");
  const [offer] = recallFor(compared.profiles[0], returning).queue;
  expect(offer.activityId).toBe("strategy-find-a-job-apply");
  const board = catalog.find(m => m.kind === "strategy" && m.id === offer.activityId);
  if (!board || board.kind !== "strategy") throw new Error("Missing helper board");
  const [miss] = play(compared, board.id, returning, { outcome: strategyResult(board, 0).outcome }).profiles;
  const [solve] = play(compared, board.id, returning, { outcome: strategyResult(board, 1).outcome }).profiles;
  expect(miss.completed[board.id]).toBeUndefined();
  expect(miss.stars.awards.filter(award => award.subject === `${board.id}@1`)).toEqual([]);
  expect(solve.completed[board.id]).toBe("independent");
  expect(solve.stars.awards.filter(award => award.subject === `${board.id}@1`).map(award => award.reason)).toEqual(["completion", "independent"]);
});

it("SQ-23 AC-02: an unaided strategy miss schedules a spaced retry and retains the revealed hint separately", () => {
  const board = "strategy-knight-room-apply";
  const miss = { id: "strategy-miss", outcome: "wrong-answer" } as const;
  const state = explorer();
  const missed = play(state, board, visit, miss);
  const id = missed.activeId!;
  const [outside, otherOutside] = ["rook-01", "bishop-01"];
  const once = play(missed, outside);
  const spaced = play(once, otherOutside);
  expect(recallFor(once.profiles[0], visit).queue).toEqual([]);
  expect(recallFor(spaced.profiles[0], visit).queue).toMatchObject([
    { activityId: board, reason: { kind: "retry", eventId: miss.id } },
  ]);
  expect(missed.profiles[0].history).toMatchObject([{ id: miss.id, assistance: "independent", diagnostic: "wrong-answer" }]);
  expect(missed.profiles[0].pendingHelp[board]).toBe("hinted");
  expect(missed.profiles[0].stars.helpRequests).toMatchObject([{ after: 1, activityId: board, assistance: "hinted" }]);

  const restored = importBackup(exportBackup(spaced), spaced.revision);
  const solved = play(restored, board);
  expect(solved.profiles[0].history.at(-1)).toMatchObject({ assistance: "hinted", diagnostic: "solved" });
  expect(solved.profiles[0].stars.awards.filter(award => award.subject === `${board}@1`).map(award => award.reason)).toEqual(["completion"]);
  expect(play(solved, board, visit, miss).profiles[0]).toEqual(solved.profiles[0]);
  const previouslyShown = retainHelp(state, id, board, "demonstrated");
  const stronger = play(previouslyShown, board, visit, miss).profiles[0];
  expect(stronger.history.at(-1)?.assistance).toBe("demonstrated");
  expect(stronger.pendingHelp[board]).toBe("demonstrated");
  expect(stronger.stars.helpRequests).toEqual(previouslyShown.profiles[0].stars.helpRequests);
});
