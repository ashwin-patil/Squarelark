import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { celebrationsFor } from "../../src/celebrations";
import { exactTargets, missionById, targetDemoText, targetSquares } from "../../src/engine";
import { freshQuestions } from "../../src/freshPractice";
import {
  adventurePlanFor, beginPractice, beginStandalone, beginVision, createProfile, ensureAdventure, ensureDailyPuzzles,
  exportBackup, importBackup, loadLearning, migrate, puzzleHelp, recordEvent, replayPractice, requestedHelp,
  resetProfile, retainHelp, saveEvent, saveLearning, turnQuestion, validateState, type LearningState, type RecordInput,
} from "../../src/learning";
import { mastersTurn } from "../../src/masters";
import { academyGame, evaluateOpeningMove, openingCardFor } from "../../src/openingAcademy";
import { currentPracticeTurn, planPractice } from "../../src/practice";
import { eventMission, questionFor, questionMission, recentQuestionKeys } from "../../src/practiceInstances";
import { practiceQuestionKey } from "../../src/practiceQuestionKey";
import { generatePracticeQuestion, resolvePracticeQuestion } from "../../src/practiceVariants";
import { recallWithEvidence } from "../../src/recall";
import { readProgress, saves, seedProgress } from "../fixtures/progress";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

const ref = (activityId: string, seed = 0) => ({ activityId, contentVersion: 1, generatorVersion: 1, seed } as const);
const supply = (activityId: string) => generatePracticeQuestion(ref(activityId));
const restore = (s: LearningState) => importBackup(exportBackup(s), s.revision);
const activityId = "place-01";
const first = resolvePracticeQuestion(ref(activityId));
const second = generatePracticeQuestion(ref(activityId), new Set([first.key]));
const practiceTurn = (s: LearningState) => currentPracticeTurn(s.profiles[0].practice)!;

describe("#138 AC-01/02: novelty follows the selected work", () => {
  const daily = (s: LearningState) => restore(ensureDailyPuzzles(s, s.activeId!, returning.today, returning.sessionId,
    freshQuestions(s.profiles[0], returning))).profiles[0].puzzles![returning.today];

  it("retains guided priority, the named prerequisite and the familiar defender after a miss", () => {
    const familiar = play(explorer(), activityId);
    const rook = "move-rook-02";
    const guided = play(familiar, rook, visit, { assistance: "demonstrated" });
    const hint = play(familiar, rook, visit, { assistance: "hinted" });
    const set = daily(guided);
    expect(set.steps[0]).toMatchObject({ activityId: "move-rook-01", purpose: "reinforcement" });
    expect(questionFor(set, "move-rook-01")).toBeUndefined();
    expect(daily(hint).steps[1]).toMatchObject({ activityId: rook, purpose: "detective" });
    expect(questionFor(daily(hint), rook)).toBeDefined();
    for (const s of [guided, hint]) expect(daily(s).steps[2].purpose).not.toBe("transfer");
    const learned = play(familiar, rook);
    const transfer = daily(learned);
    expect(transfer.steps[2]).toMatchObject({ activityId: "move-rook-04", purpose: "transfer" });
    expect(questionFor(transfer, rook)).toBeDefined();
    const miss = play(explorer(), "interaction-defend-01", visit, { outcome: "unsolved" });
    expect(daily(miss).steps[1]).toMatchObject({ activityId: "interaction-defend-01", purpose: "detective" });
    expect(questionFor(daily(miss), "interaction-defend-01")).toBeDefined();
  });

  it("pins the advanced seed across modes, keeps exact retries and does not share another explorer's exclusions", () => {
    const initial = play(explorer(), activityId), id = initial.activeId!;
    const seen = play(beginStandalone(initial, id, activityId, () => resolvePracticeQuestion(ref(activityId, 2))),
      activityId, visit, { standalone: true, question: ref(activityId, 2) });
    const set = daily(seen);
    expect(questionFor(set, activityId)).toEqual(ref(activityId, 3));
    const startAgain = (state: LearningState) => beginStandalone(state, id, activityId, freshQuestions(state.profiles[0], returning, "standalone"));
    const started = startAgain(seen);
    const question = ref(activityId, 3);
    const turn = { standalone: true, question };
    const missed = play(started, activityId, returning, { ...turn, outcome: "wrong-answer" });
    const helped = retainHelp(missed, id, activityId, "hinted", undefined, turn);
    expect(startAgain(restore(helped)).profiles[0].standaloneQuestions).toEqual([question]);
    expect(questionFor(daily(helped), activityId)).toEqual(question);
    const done = play(helped, activityId, returning, turn);
    const replay = beginStandalone(done, id, activityId, freshQuestions(done.profiles[0], returning, "replay"));
    expect(replay.profiles[0].standaloneQuestions).toEqual([question]);
    expect(startAgain(done).profiles[0].standaloneQuestions).not.toEqual([question]);
    const two = createProfile(done, "Fern", "frog");
    expect(beginStandalone(two, two.activeId!, activityId, freshQuestions(two.profiles[1], returning, "standalone"))
      .profiles[1].standaloneQuestions).toBeUndefined();
  });

  it("keeps the actual independent source start out of subsequent transfer boards", () => {
    const source = "move-knight-02", target = "move-knight-04";
    const initial = explorer(), id = initial.activeId!;
    let state = play(beginStandalone(initial, id, source, supply), source, visit, { standalone: true, question: ref(source) });
    const learned = eventMission(state.profiles[0].history[0]);
    if (learned.kind !== "movement") throw new Error("Expected a knight trace.");
    expect(daily(state).steps[2]).toMatchObject({ activityId: target, purpose: "transfer" });
    for (let i = 0; i < 7; i++) {
      state = beginStandalone(state, id, target, freshQuestions(state.profiles[0], returning, "standalone"));
      const question = turnQuestion(state.profiles[0], target, { standalone: true });
      const board = questionMission(target, question);
      if (board.kind !== "movement") throw new Error("Expected a transfer trace.");
      expect(board.piece).toBe(learned.piece);
      expect(board.from).not.toBe(learned.from);
      state = play(state, target, returning, { standalone: true, question });
    }
  });

  it("refreshes recency on repeated keys and excludes the same full-board task across Vision and Practice", () => {
    let state = play(play(play(explorer(), "place-02"), activityId), "place-02");
    expect([...recentQuestionKeys(state.profiles[0])]).toEqual([activityId, "place-02"].map(id => practiceQuestionKey(missionById(id))));
    state = play(state, "parent-vision-a4", visit, { visionMode: "parent" });
    const id = state.activeId!;
    state = beginVision(state, id, freshQuestions(state.profiles[0], visit));
    const profile = state.profiles[0];
    expect(questionFor(profile.vision.round, "vision-a4")).toBeDefined();
    const ids = planPractice(profile, visit, "big", { kind: "skill", id: "board.coordinates" }).activityIds;
    const set = beginPractice(state, id, ids, freshQuestions(profile, visit)).profiles[0].practice!;
    const keys = ids.map(a => practiceQuestionKey(questionMission(a, questionFor(set, a))));
    expect(new Set(keys).size).toBe(ids.length);
    for (const key of recentQuestionKeys(profile)) expect(keys).not.toContain(key);
  });

  it("keeps a changed opening even when the same developing move still works, then reuses the oldest board", () => {
    const board = "opening-different-reply";
    let state = explorer();
    const keys = [];
    for (let i = 0; i < 9; i++) {
      state = beginStandalone(state, state.activeId!, board, freshQuestions(state.profiles[0], visit, "standalone"));
      const question = turnQuestion(state.profiles[0], board, { standalone: true });
      state = play(state, board, visit, { standalone: true, question });
      const mission = eventMission(state.profiles[0].history.at(-1)!);
      if (mission.kind !== "opening") throw new Error("Expected an opening.");
      const card = openingCardFor(mission.id, mission.history);
      if (card.kind !== "plan" || !card.introReply) throw new Error("Expected Black's reply.");
      const position = academyGame([...card.history, card.introReply]);
      expect(evaluateOpeningMove(card, 0, position, "b1c3").outcome).toBe("accepted");
      keys.push(practiceQuestionKey(mission));
    }
    expect(new Set(keys.slice(0, 8)).size).toBe(8);
    expect(keys[8]).toBe(keys[0]);
  });

  it("continues a generated Puzzle Masters reply in a new Playground set", () => {
    const board = "masters-21", initial = explorer(), id = initial.activeId!;
    const { mission, ref: question } = resolvePracticeQuestion(ref(board));
    if (mission.kind !== "masters" || !mission.replies) throw new Error("Expected a reply line.");
    const mastersMove = mastersTurn(mission).answers[0].lan;
    const partial = play(beginStandalone(initial, id, board, supply), board, visit,
      { standalone: true, question, outcome: "progress", mastersMove });
    const resumed = restore(beginPractice(partial, id, [board], freshQuestions(partial.profiles[0], returning)));
    expect(questionFor(resumed.profiles[0].practice, board)).toEqual(question);
    const done = play(resumed, board, returning, {
      practice: practiceTurn(resumed), question, mastersMove: mastersTurn(mission, mastersMove).answers[0].lan,
    });
    expect(restore(done).profiles[0].history.map(e => e.diagnostic)).toEqual(["progress", "solved"]);
  });
});

describe("#136 AC-01: exact saved instances", () => {
  it("pins the returned seed after exclusion, not the request, and reconstructs the full exercise after upgrade", () => {
    const old = migrate(saves.v5), id = old.activeId!;
    const original = old.profiles[0];
    const state = beginPractice(old, id, [activityId, "piece-01"], id => id === activityId ? second : supply(id));
    const p = restore(state).profiles[0];
    expect(p.history).toEqual(original.history);
    expect(p.history.map(eventMission)).toEqual(original.history.map(e => missionById(e.activityId)));
    expect(p.vision).toEqual(original.vision);
    expect(p.practice?.questions).toEqual([ref(activityId, 1)]);
    const question = turnQuestion(p, activityId, { practice: practiceTurn(state) });
    const mission = questionMission(activityId, question);
    expect(mission).toEqual(second.mission);
    expect(mission).toMatchObject({
      kind: "coordinate", instruction: "Find b3 in the patch, then check.", hint: "Follow file b until you reach rank 3.",
    });
    expect(targetDemoText(targetSquares(mission), true)).toContain("Look for b3.");
    expect(exactTargets(mission, ["b3"])).toBe(true);
    for (const wrong of ["a3", "b4"]) expect(exactTargets(mission, [wrong])).toBe(false);
    expect(restore(beginPractice(old, id, [activityId])).profiles[0].practice).not.toHaveProperty("questions");
  });

  it("rejects unknown versions, injected answers, mismatched, unavailable and duplicate pins before replacement", () => {
    const old = explorer(), id = old.activeId!;
    const state = beginPractice(old, id, [activityId, "piece-01"], supply);
    const original = exportBackup(state);
    for (const questions of [
      [{ ...first.ref, generatorVersion: 2 }], [{ ...first.ref, contentVersion: 2 }],
      [{ ...first.ref, seed: -1 }], [{ ...first.ref, solution: "a3" }], [ref("piece-01")],
      [ref("place-02")], [first.ref, ref(activityId, 1)], [ref("unknown")], [],
    ]) {
      const backup = JSON.parse(original);
      backup.state.profiles[0].practice.questions = questions;
      expect(() => importBackup(JSON.stringify(backup), 9)).toThrow();
      expect(() => migrate(backup.state)).toThrow();
    }
    expect(() => beginPractice(old, id, ["place-02"], () => first)).toThrow(/selected activity/);
    expect(exportBackup(state)).toBe(original);
  });

  it("does not overwrite an unreadable local generator version or silently restart the exercise", async () => {
    const old = explorer(), id = old.activeId!;
    const state = beginPractice(old, id, [activityId], supply);
    const invalid = JSON.parse(exportBackup(state)).state;
    invalid.profiles[0].practice.questions[0].generatorVersion = 2;
    await seedProgress(invalid);
    try {
      await expect(loadLearning()).rejects.toThrow(/generatorVersion/);
      await expect(saveLearning(old)).rejects.toThrow(/generatorVersion/);
      expect(await readProgress()).toEqual(invalid);
    } finally { await seedProgress(old); }
  });

  it("rejects losing or switching a standalone pin after a hint or miss, but allows a fresh board after completion", () => {
    const initial = explorer(), id = initial.activeId!;
    const turn = { standalone: true, question: first.ref };
    const started = beginStandalone(initial, id, activityId, supply);
    const hinted = retainHelp(started, id, activityId, "hinted", undefined, turn);
    const missed = play(started, activityId, visit, { ...turn, outcome: "wrong-answer" });
    for (const state of [hinted, missed]) {
      const backup = JSON.parse(exportBackup(state));
      for (const pins of [undefined, [ref(activityId, 1)]]) {
        backup.state.profiles[0].standaloneQuestions = pins;
        expect(() => importBackup(JSON.stringify(backup), 1)).toThrow(/standalone question/i);
      }
      const solved = play(restore(state), activityId, visit, turn);
      const next = restore(beginStandalone(solved, id, activityId, () => second));
      expect(next.profiles[0].standaloneQuestions).toEqual([ref(activityId, 1)]);
    }
  });
});

describe("#136 AC-02: independent routes and help", () => {
  it("keeps a partial set across midnight and a completed set that day; checks help, misses and solves against its pin", () => {
    let state = explorer();
    const id = state.activeId!, puzzle = { day: start, position: 1 } as const;
    state = ensureDailyPuzzles(state, id, start, visit.sessionId, supply);
    const set = state.profiles[0].puzzles![start];
    expect(set.questions).toEqual([first.ref, ref("place-02")]);
    state = play(state, "square-01", visit, { puzzle: { day: start, position: 0 } });
    state = retainHelp(state, id, activityId, "hinted", puzzle, { question: first.ref });
    state = play(state, activityId, visit, { puzzle, question: first.ref, outcome: "wrong-answer" });
    const unused = vi.fn(() => second);
    state = ensureDailyPuzzles(restore(state), id, returning.today, returning.sessionId, unused);
    expect(unused).not.toHaveBeenCalled();
    expect(puzzleHelp(state.profiles[0], activityId, puzzle)).toBe("hinted");
    expect(state.profiles[0].puzzles![start]).toMatchObject({ cursor: 1, questions: set.questions });
    expect(() => play(state, activityId, returning, { puzzle })).toThrow(/question/);
    state = play(state, activityId, returning, { puzzle, question: first.ref });
    state = play(state, "place-02", returning, { puzzle: { day: start, position: 2 }, question: ref("place-02") });
    expect(restore(ensureDailyPuzzles(state, id, start, visit.sessionId, unused))).toEqual(state);
    expect(unused).not.toHaveBeenCalled();
    expect(state.profiles[0].history.map(e => e.assistance)).toEqual(["demonstrated", "hinted", "hinted", "independent"]);
    expect(state.profiles[0].stars.awards.filter(a => a.reason === "daily-set")).toHaveLength(1);
    for (const edit of ["help", "miss", "solve"]) {
      const forged = structuredClone(state), p = forged.profiles[0];
      const row = edit === "help" ? p.stars.helpRequests![0] : p.history[edit === "miss" ? 1 : 2];
      row.question = ref(activityId, 1);
      expect(() => validateState(forged)).toThrow();
    }
  });

  it("does not pin an outing preview, reroll a started outing or replace an unfinished Vision round", () => {
    let state = play(play(explorer(), activityId), "move-rook-02", visit, { assistance: "demonstrated" });
    const id = state.activeId!, plan = adventurePlanFor(state.profiles[0], returning.today);
    expect(plan.missionIds[0]).toBe(activityId);
    expect(state.profiles[0].adventure).toBeNull();
    state = ensureAdventure(state, id, returning.today, supply);
    const outing = state.profiles[0].adventure!;
    expect(questionFor(outing, activityId)).toEqual(first.ref);
    state = play(state, activityId, { ...returning, sessionId: outing.id }, { adventureId: outing.id, question: first.ref });
    const unused = vi.fn(() => second);
    state = ensureAdventure(restore(state), id, "2028-03-01", unused);
    expect(state.profiles[0].adventure).toEqual({ ...outing, cursor: 1 });
    expect(eventMission(state.profiles[0].history.at(-1)!)).toEqual(first.mission);
    state = beginVision(state, id, supply);
    const round = state.profiles[0].vision.round!;
    const marker = resolvePracticeQuestion(ref("vision-a4"));
    expect(questionFor(round, "vision-a4")).toEqual(marker.ref);
    expect(() => play(state, "vision-a4", returning, { visionRoundId: round.id })).toThrow(/saved question/);
    state = play(state, "vision-a4", returning, { visionRoundId: round.id, question: marker.ref });
    state = beginVision(restore(state), id, unused);
    expect(state.profiles[0].vision.round).toEqual({ ...round, cursor: 1 });
    expect(eventMission(state.profiles[0].history.at(-1)!)).toEqual(marker.mission);
    expect(unused).not.toHaveBeenCalled();
    state.profiles[0].vision.round!.questions = [first.ref];
    expect(() => validateState(state)).toThrow(/Unexpected saved question/);
  });

  it("resolves the actual transfer source and rejects a daily pin that relies on later evidence", () => {
    const initial = explorer(), id = initial.activeId!, source = "move-knight-02";
    const learned = play(beginStandalone(initial, id, source, supply), source, visit, { standalone: true, question: ref(source) });
    const state = restore(ensureDailyPuzzles(learned, id, returning.today, returning.sessionId, supply));
    const p = state.profiles[0], set = p.puzzles![returning.today];
    expect(eventMission(p.history[0])).toMatchObject({ from: "a7", choices: ["c6"] });
    expect(set.steps[2]).toMatchObject({ activityId: "move-knight-04", purpose: "transfer" });
    expect(questionFor(set, "move-knight-04")).toEqual(ref("move-knight-04"));
    set.openedAfter = 0;
    expect(() => validateState(state)).toThrow(/independent source/);
  });

  it("only accepts a transfer as a generated warm-up when it was already seen at opening", () => {
    const known = play(explorer(), "move-knight-04"), id = known.activeId!;
    const state = restore(ensureDailyPuzzles(known, id, returning.today, returning.sessionId, supply));
    const set = state.profiles[0].puzzles![returning.today];
    expect(set.steps[0]).toMatchObject({ activityId: "move-knight-04", purpose: "warm-up" });
    expect(questionFor(set, "move-knight-04")).toEqual(ref("move-knight-04"));
    set.openedAfter = 0;
    expect(() => validateState(state)).toThrow(/Unseen transfer/);
  });

  it("does not show a demo on another board or let a sibling clear its assistance and earn independent credit", () => {
    let state = explorer();
    const id = state.activeId!, standalone = { standalone: true, question: first.ref };
    state = beginStandalone(state, id, activityId, supply);
    state = retainHelp(state, id, activityId, "demonstrated", undefined, standalone);
    state = beginStandalone(restore(state), id, activityId, () => second);
    state = beginPractice(state, id, [activityId], () => second);
    const practice = practiceTurn(state), question = ref(activityId, 1);
    expect(requestedHelp(state.profiles[0], activityId, question)).toBe("independent");
    expect(() => retainHelp(state, id, activityId, "hinted", practice, { question: first.ref })).toThrow(/question/);
    const forged = retainHelp(state, id, activityId, "hinted", practice, { question });
    forged.profiles[0].stars.helpRequests!.at(-1)!.question = first.ref;
    expect(() => validateState(forged)).toThrow(/Help does not match/);
    state = play(state, activityId, visit, { practice, question });
    expect(requestedHelp(restore(state).profiles[0], activityId, first.ref)).toBe("demonstrated");
    state = play(state, activityId, returning, standalone);
    state = beginStandalone(state, id, activityId, () => second);
    state = play(state, activityId, returning, { standalone: true, question });
    const p = restore(state).profiles[0];
    expect(p.standaloneQuestions).toBeUndefined();
    expect(p.history.map(e => e.assistance)).toEqual(["demonstrated", "demonstrated", "demonstrated"]);
    expect(p.stars.awards.map(a => a.reason)).toEqual(["completion"]);
    expect(recallWithEvidence(p, returning).independentEvents.size).toBe(0);
    expect(p.stars.helpRequests![0].question).toEqual(first.ref);
  });

  it("keeps the unfinished turn's hint when another route solves even the identical seed", () => {
    let state = explorer();
    const id = state.activeId!, standalone = { standalone: true, question: first.ref };
    state = beginStandalone(state, id, activityId, supply);
    state = retainHelp(state, id, activityId, "hinted", undefined, standalone);
    state = beginPractice(state, id, [activityId], supply);
    state = restore(play(state, activityId, visit, { practice: practiceTurn(state), question: first.ref }));
    expect(requestedHelp(state.profiles[0], activityId, first.ref)).toBe("hinted");
    const finished = restore(play(state, activityId, returning, standalone));
    expect(finished.profiles[0].history.at(-1)?.assistance).toBe("hinted");
    finished.profiles[0].history.at(-1)!.assistance = "independent";
    expect(() => validateState(finished)).toThrow(/lost recorded help/);
  });
});

describe("#136 AC-03: local integrity", () => {
  it("commits the exact turn once, including after a failed write, conflict, replay and restore", async () => {
    const base = explorer(), id = base.activeId!;
    await seedProgress(base);
    const started = await saveLearning(beginPractice(base, id, [activityId], () => second));
    const practice = practiceTurn(started);
    const action: RecordInput = { id: "solve", activityId, question: ref(activityId, 1), practice, sessionId: visit.sessionId,
      assistance: "independent", outcome: "completed" };
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => { throw new Error("Storage full"); });
    try { await expect(saveEvent(started, id, action)).rejects.toThrow("Storage full"); }
    finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(started);
    const { state, newAwards } = await saveEvent(started, id, action);
    expect(newAwards.map(a => a.reason)).toEqual(["completion", "independent"]);
    await expect(saveEvent(started, id, action)).rejects.toThrow(/Another tab/);
    expect(await saveEvent(state, id, action)).toEqual({ state, newAwards: [] });
    expect(() => recordEvent(state, id, { ...action, question: first.ref })).toThrow(/question attempt/);
    const saved = await loadLearning();
    expect(saved).toEqual(state);
    const before = saved.profiles[0];
    expect(before.history).toHaveLength(1);
    expect(eventMission(before.history[0])).toEqual(second.mission);
    expect(before.practice?.completedEventIds).toEqual([action.id]);
    const replay = restore(replayPractice(saved, id, practice.id));
    expect(turnQuestion(replay.profiles[0], activityId, { practice: practiceTurn(replay) })).toEqual(action.question);
    expect(() => recordEvent(replay, id, { ...action, id: "extra", practice: practiceTurn(replay) })).toThrow(/Practice/);
    const after = replayPractice(replay, id, practice.id, 0);
    expect(restore(after)).toEqual(saved);
    expect(celebrationsFor(after.profiles[0])).toEqual(celebrationsFor(before));
    const restored = await saveLearning(restore(after), { replaceProfiles: true });
    expect(restored.profiles[0].journey.resetId).not.toBe(before.journey.resetId);
    expect(restored.profiles[0].history).toEqual(before.history);
    const forged = structuredClone(saved);
    forged.profiles[0].practice!.questions = [first.ref];
    expect(() => validateState(forged)).toThrow(/question/);
  });

  it("bounds comparison to 32 actual attempts, not ids, and isolates explorer histories and resets", () => {
    let state = explorer();
    const id = state.activeId!;
    state = play(beginStandalone(state, id, activityId, supply), activityId, visit, { standalone: true, question: first.ref });
    state = play(beginStandalone(state, id, activityId, () => second), activityId, visit, { standalone: true, question: ref(activityId, 1) });
    expect(recentQuestionKeys(state.profiles[0])).toEqual(new Set([first.key, second.key]));
    expect(state.profiles[0].stars.awards).toHaveLength(2);
    for (let i = 0; i < 31; i++) state = play(state, "piece-01");
    state = createProfile(state, "Fern", "frog");
    const other = state.activeId!;
    state = beginStandalone(state, other, activityId, supply);
    const [scout, fern] = restore(state).profiles;
    expect(recentQuestionKeys(scout).has(first.key)).toBe(false);
    expect(recentQuestionKeys(scout).has(second.key)).toBe(true);
    expect(recentQuestionKeys(fern).size).toBe(0);
    expect(resetProfile(state, other).profiles[1].standaloneQuestions).toBeUndefined();
    const reset = restore(resetProfile(state, id));
    expect(recentQuestionKeys(reset.profiles[0]).size).toBe(0);
    expect(reset.profiles[1]).toEqual(fern);
  });
});
