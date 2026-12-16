import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  beginPractice, beginVision, ensureAdventure, exportBackup, importBackup, loadLearning, recordEvent,
  resetProfile, retainHelp, saveLearning, updateProfile, validateState, type RecordInput,
} from "../../src/learning";
import { recallFor } from "../../src/recall";
import { explorer, visit } from "../fixtures/recall";

const now = new Date(`${visit.today}T12:00:00`);
const boards = ["move-bishop-02", "move-bishop-04"];
const setup = () => {
  const state = explorer();
  return beginVision(ensureAdventure(state, state.activeId!, visit.today), state.activeId!);
};

describe("SQ-12 AC-02: practice checkpoint contract", () => {
  it("saves the next board and the truthful solve together without changing other routes", async () => {
    const initial = setup(), id = initial.activeId!;
    const { adventure, journey, vision } = initial.profiles[0];
    const prior = await saveLearning(beginPractice(initial, id, boards));
    const set = prior.profiles[0].practice!;
    const helped = retainHelp(prior, id, boards[0], "hinted", { id: set.id, cursor: 0 });
    const action: RecordInput = {
      id: "practice-completion", activityId: boards[0], outcome: "completed", assistance: "independent",
      sessionId: visit.sessionId, now, practice: { id: set.id, cursor: 0 },
    };
    const next = recordEvent(helped, id, action);
    expect(await loadLearning()).toEqual(prior);
    const saved = await saveLearning(next);
    expect(await loadLearning()).toEqual(saved);
    expect(saved.profiles[0]).toMatchObject({
      adventure, journey, vision, practice: { activityIds: boards, completedEventIds: [action.id] },
      history: [{ id: action.id, assistance: "hinted", outcome: "completed", sessionId: visit.sessionId }],
    });
    expect(recordEvent(saved, id, action)).toEqual(saved);
    expect(importBackup(exportBackup(saved), saved.revision)).toEqual(saved);
    expect(resetProfile(saved, id).profiles[0].practice).toBeUndefined();
  });

  it("rejects help and attempts from replaced or advanced turns", () => {
    const initial = setup(), id = initial.activeId!;
    const started = beginPractice(initial, id, boards);
    const practice = { id: started.profiles[0].practice!.id, cursor: 0 };
    const action = { id: "old-attempt", activityId: boards[0], assistance: "independent", outcome: "completed", sessionId: visit.sessionId, now, practice } as const;
    const helped = retainHelp(started, id, boards[0], "hinted", practice);
    const replaced = beginPractice(helped, id, boards);
    expect(() => recordEvent(replaced, id, action)).toThrow(/practice set has changed/i);
    const solved = recordEvent(helped, id, action);
    expect(() => recordEvent(solved, id, { ...action, id: "late-action" })).toThrow(/practice set has changed/i);
    for (const [state, expected] of [[replaced, { [boards[0]]: "hinted" }], [solved, {}]] as const) {
      expect(() => retainHelp(state, id, boards[0], "demonstrated", practice)).toThrow(/practice set has changed/i);
      expect(state.profiles[0].pendingHelp).toEqual(expected);
    }
    const miss = recordEvent(started, id, { ...action, outcome: "bad-trace" });
    expect(miss.profiles[0].practice).toEqual(started.profiles[0].practice);
  });

  it("rejects starting, saving help and recording Practice while the explorer is paused", () => {
    const initial = setup(), id = initial.activeId!;
    const started = beginPractice(initial, id, boards), profile = started.profiles[0];
    const paused = updateProfile(started, id, p => ({ ...p, settings: { ...p.settings, paused: true } }));
    const practice = { id: profile.practice!.id, cursor: 0 };
    expect(() => beginPractice(paused, id, boards)).toThrow(/paused/i);
    expect(() => retainHelp(paused, id, boards[0], "hinted", practice)).toThrow(/paused/i);
    expect(() => recordEvent(paused, id, {
      id: "paused-attempt", activityId: boards[0], outcome: "completed", assistance: "independent",
      sessionId: visit.sessionId, now, practice,
    })).toThrow(/paused/i);
    expect(paused.profiles[0]).toMatchObject({ practice: profile.practice, pendingHelp: {}, history: [] });
  });

  it("rejects mixed Practice evidence when recording attempts or validating saved history", () => {
    const initial = setup(), id = initial.activeId!;
    const started = beginPractice(initial, id, boards), profile = started.profiles[0];
    const action = {
      id: "practice-solve", activityId: boards[0], outcome: "completed", assistance: "independent",
      sessionId: visit.sessionId, now, practice: { id: profile.practice!.id, cursor: 0 },
    } as const;
    for (const route of [
      { adventureId: profile.adventure!.id }, { journeyPosition: profile.journey.cursor },
      { visionRoundId: profile.vision.round!.id }, { visionMode: "parent" as const },
    ]) {
      expect(() => recordEvent(started, id, { ...action, ...route })).toThrow(/practice set has changed/i);
    }
    const saved = recordEvent(started, id, action), completed = saved.profiles[0];
    expect(validateState(saved)).toEqual(saved);
    for (const route of [
      { journeyPosition: profile.journey.cursor, journeyRun: profile.journey.run },
      { vision: { roundId: profile.vision.round!.id, orientation: profile.vision.orientation, mode: "round" } },
    ]) {
      expect(() => validateState({
        ...saved, profiles: [{ ...completed, history: [{ ...completed.history[0], ...route }] }],
      })).toThrow(/mixed practice evidence/i);
    }
  });

  it("validates optional checkpoints and rejects duplicates, Vision boards and unsupported cursor evidence", () => {
    const initial = explorer(), id = initial.activeId!;
    expect(validateState(initial)).toEqual(initial);
    const started = beginPractice(initial, id, boards);
    const profile = started.profiles[0], set = profile.practice!;
    for (const change of [
      { id: "bad-id" }, { activityIds: [] }, { activityIds: [boards[0], boards[0]] },
      { activityIds: ["vision-a4"] }, { activityIds: ["not-a-board"] },
      { completedEventIds: ["invented"] }, { completedEventIds: ["a", "b", "c"] }, { unexpected: true },
    ]) {
      expect(() => validateState({ ...started, profiles: [{ ...profile, practice: { ...set, ...change } }] })).toThrow();
    }
    const backup = JSON.parse(exportBackup(started));
    backup.state.profiles[0].practice.completedEventIds = ["fabricated-even-without-daily"];
    expect(() => importBackup(JSON.stringify(backup), started.revision)).toThrow(/no matching completion evidence/i);
    expect(importBackup(exportBackup(started), started.revision)).toEqual(started);
    const worldTurn = recordEvent(started, id, {
      id: "world-solve", activityId: boards[0], outcome: "completed", assistance: "independent", sessionId: visit.sessionId, now,
    });
    expect(() => validateState({
      ...worldTurn, profiles: [{ ...worldTurn.profiles[0], practice: { ...set, completedEventIds: ["world-solve"] } }],
    })).toThrow(/no matching completion evidence/i);
  });

  it("does not mistake a five-stop Practice visit on Daily boards for an old Daily group", () => {
    let state = explorer();
    const id = state.activeId!;
    state = ensureAdventure(state, id, "2028-02-27");
    const overlap = ["rook-01", "piece-01", "piece-02", "piece-03", "bishop-01"];
    state = beginPractice(state, id, overlap);
    const set = state.profiles[0].practice!;
    for (const [cursor, activityId] of overlap.entries()) {
      state = recordEvent(state, id, {
        id: `overlap-${cursor}`, activityId, outcome: "completed", assistance: "independent",
        sessionId: visit.sessionId, now, practice: { id: set.id, cursor },
      });
    }
    const queue = recallFor(state.profiles[0], { ...visit, sessionId: "new-visit" }).queue;
    expect(queue).toContainEqual(expect.objectContaining({ conceptId: "recognition.knight", reason: { kind: "assisted", eventId: "overlap-1" } }));
  });
});
