import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { recommend } from "../../src/curriculum";
import { beginVision, ensureAdventure, exportBackup, importBackup, introduce, loadLearning, migrate, retainHelp, type LearningState } from "../../src/learning";
import { recallFor } from "../../src/recall";
import { saves, seedProgress } from "../fixtures/progress";
import { calendar, explorer, play, returning, start, visit } from "../fixtures/recall";

const recall = (state: LearningState, clock = visit) => recallFor(state.profiles[0], clock);
const trace = "move-knight-02", transfer = "move-knight-04";

describe("AC-01: spaced recall", () => {
  it("advances only on due solves, including leap day, and offers just one return after a long break", () => {
    let state = explorer();
    for (const [today, days, dueDate] of calendar) {
      const clock = { today, sessionId: today };
      state = play(state, "rook-01", clock);
      const schedule = { kind: "interval", days, dueDate };
      expect(recall(state, clock).concepts[0].schedule).toMatchObject(schedule);
      state = play(state, "rook-01", { today, sessionId: "replay" });
      expect(recall(state, clock).queue).toEqual([]);
      expect(recall(state, { ...clock, today: dueDate }).queue).toMatchObject([
        { activityId: "rook-02", selection: "unseen-equivalent", reason: schedule },
      ]);
    }
    const later = { sessionId: "welcome", today: "2030-12-30" };
    const before = recall(state, later);
    expect(before.queue).toHaveLength(1);
    expect(before.concepts[0].level).toBe("Remembered");
    expect(before.concepts[0].evidence.delayed).toHaveLength(5);
    expect(recall(play(state, "rook-01", later), later)).toMatchObject({
      queue: [], concepts: [{ schedule: { days: 30, dueDate: "2031-01-29" } }],
    });
  });

  it("does not move the due date on an early rehearsal, or advance through missed intervals", () => {
    const state = play(play(explorer(), trace), transfer, returning);
    const early = { today: "2028-03-02", sessionId: "early" };
    const rehearsed = play(state, trace, early);
    expect(recall(rehearsed, early)).toMatchObject({
      queue: [], concepts: [{ schedule: { days: 3, dueDate: "2028-03-03" }, evidence: { delayed: ["turn-1"] } }],
    });
    const late = { today: "2031-05-01", sessionId: "late" };
    expect(recall(play(rehearsed, transfer, late), late).concepts[0].schedule).toMatchObject({ days: 7, dueDate: "2031-05-08" });
  });

  it("spaces a miss after success, even after a correction or duplicate, then restarts at one day", () => {
    let state = play(play(explorer(), trace), transfer, returning);
    state = play(state, trace, returning, { outcome: "bad-trace" });
    state = play(state, trace, returning, { id: "turn-2" });
    state = play(state, trace, returning);
    expect(recall(state, returning)).toMatchObject({
      queue: [], concepts: [{ level: "Remembered", schedule: { kind: "retry", eventId: "turn-2" } }],
    });
    state = play(play(state, "piece-01", returning), "piece-01", returning);
    state = play(state, "rook-01", returning, { outcome: "progress" });
    expect(recall(state, returning).queue).toEqual([]);
    state = play(state, "piece-02", returning);
    expect(recall(state, returning).queue).toMatchObject([{ conceptId: "movement.knight", reason: { kind: "retry" } }]);
    const recovered = recall(play(state, transfer, returning), returning);
    expect(recovered.queue).toEqual([]);
    expect(recovered.concepts.find(c => c.conceptId === "movement.knight")).toMatchObject({
      schedule: { days: 1, dueDate: "2028-03-01" }, evidence: { delayed: ["turn-1"] },
    });
  });

  it("allows a sparse missed item next visit without inventing intervening work", () => {
    const state = play(explorer(), "piece-01", visit, { outcome: "wrong-answer" });
    expect(recall(state)).toMatchObject({ concepts: [{ level: "Discovered" }], queue: [] });
    const later = { ...visit, sessionId: "later" };
    expect(recall(state, later).queue).toMatchObject([
      { activityId: "piece-01", selection: "repeat", reason: { kind: "retry" }, explanation: expect.stringContaining("new visit") },
    ]);
    const copied = play(state, "piece-01", later);
    expect(recall(copied, later)).toMatchObject({ concepts: [{ level: "Learning" }], queue: [] });
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const repeated = play(miss, trace, later);
    expect(recall(repeated, later)).toMatchObject({ concepts: [{ level: "Learning" }], queue: [] });
    expect(recall(play(repeated, trace, returning), returning).concepts[0].level).toBe("Growing");
  });

  it.each(["retry", "assisted"] as const)("does not mistake the Daily grouping ID for a new visit after %s", kind => {
    let state = explorer();
    state = ensureAdventure(state, state.activeId!, start);
    const { id, missionIds } = state.profiles[0].adventure!;
    state = play(state, missionIds[0], visit, {
      sessionId: id, adventureId: id,
      ...(kind === "retry" ? { outcome: "wrong-answer" } : { assistance: "hinted" }),
    });
    expect(recall(state).queue).toEqual([]);
    expect(recall(state, { ...visit, sessionId: "reload" }).queue).toEqual([]);
    expect(recall(state, returning).queue).toMatchObject([{ activityId: missionIds[0], reason: { kind } }]);
    const spaced = play(play(state, trace), "danger-01");
    expect(recall(spaced).queue.map(item => item.activityId)).toEqual(kind === "retry" ? [missionIds[0]] : []);
  });

  it("does not credit a same-day switch between Daily and a world as a fresh visit", () => {
    let state = explorer();
    const missionIds = ["rook-01", "piece-01", "piece-02", "piece-03"];
    state.profiles[0].adventure = {
      id: "daily", localDate: start, missionIds, cursor: 0, introducedKind: "rook",
    };
    state = play(state, "rook-01", visit, { sessionId: "daily", adventureId: "daily", outcome: "illegal-move" });
    const correction = play(state, "rook-02");
    expect(recall(correction)).toMatchObject({ concepts: [{ level: "Learning", schedule: { kind: "retry" } }], queue: [] });
    const worldMiss = play(state, trace, visit, { outcome: "bad-trace" });
    expect(recall(worldMiss, { ...visit, sessionId: "reload" }).queue).toMatchObject([{ conceptId: "movement.knight" }]);
    const resumed = play(state, "rook-01", returning, { sessionId: "daily", adventureId: "daily" });
    expect(recall(resumed, returning).concepts[0].level).toBe("Growing");
    let finished = correction;
    for (const id of missionIds) {
      finished = play(finished, id, visit, { sessionId: "daily", adventureId: "daily" });
    }
    for (const today of [returning.today, "2028-02-27"]) {
      const clock = { ...returning, today };
      const replaced = ensureAdventure(finished, finished.activeId!, today);
      expect(replaced.profiles[0].adventure!.id).not.toBe("daily");
      expect(recall(replaced, clock)).toEqual(recall(finished, clock));
      expect(recall(importBackup(exportBackup(replaced), 1), clock).concepts[0].level).toBe("Learning");
    }
  });

  it("credits the different Worlds board offered on a same-day return without a Daily adventure", () => {
    const state = play(explorer(), "rook-01", visit, { outcome: "illegal-move" });
    const reopened = { ...visit, sessionId: "reopened" };
    expect(state.profiles[0].adventure).toBeNull();
    const [offer] = recall(state, reopened).queue;
    expect(offer.activityId).toBe("rook-02");
    const solved = play(state, offer.activityId, reopened);
    expect(recall(solved, reopened)).toMatchObject({
      concepts: [{ level: "Growing", schedule: { kind: "interval", days: 1 } }], queue: [],
    });
    const firstDaily = ensureAdventure(solved, solved.activeId!, returning.today);
    expect(recall(firstDaily, returning)).toEqual(recall(solved, returning));
  });

  it("keeps the next-visit review after independent work on another board in the same visit", () => {
    const helped = play(explorer(), trace, visit, { assistance: "hinted" });
    const solved = play(helped, transfer);
    const reopened = { ...visit, sessionId: "reopened" };
    expect(recall(solved)).toMatchObject({
      queue: [], concepts: [{ level: "Growing", evidence: { independent: "turn-1" } }],
    });
    const { queue } = recall(solved, reopened);
    expect(queue).toMatchObject([{ reason: { kind: "assisted", eventId: "turn-0" } }]);
    expect(recall(solved, returning).queue).toMatchObject([{ reason: { kind: "assisted", eventId: "turn-0" } }]);
    const reviewed = play(solved, queue[0].activityId, reopened);
    expect(recall(reviewed, reopened)).toMatchObject({
      queue: [], concepts: [{ level: "Growing", evidence: { delayed: [] } }],
    });
    expect(recall(reviewed, returning).queue).toMatchObject([{ reason: { kind: "interval", days: 1 } }]);
    expect(recall(play(solved, transfer, returning), returning).concepts[0].level).toBe("Remembered");
  });

  it("keeps an unserved assisted return through a spaced retry and recovery in the same visit", () => {
    const helped = play(explorer(), trace, visit, { assistance: "hinted" });
    const solved = play(helped, transfer);
    const missed = play(solved, "move-knight-03", visit, { outcome: "wrong-answer" });
    const one = play(missed, "piece-01");
    expect(recall(one).queue).toEqual([]);
    const spaced = play(one, "piece-02");
    expect(recall(spaced).queue).toMatchObject([{
      conceptId: "movement.knight", reason: { kind: "retry", eventId: "turn-2" },
    }]);
    const recovered = play(spaced, "move-knight-03");
    expect(recall(recovered).queue).toEqual([]);
    expect(recall(recovered).concepts.at(-1)).toMatchObject({
      level: "Growing", evidence: { delayed: [] }, schedule: { kind: "interval", days: 1 },
    });
    const reopened = { ...visit, sessionId: "reopened" };
    const knightQueue = (state: LearningState) =>
      recall(state, reopened).queue.filter(item => item.conceptId === "movement.knight");
    expect(knightQueue(recovered)).toMatchObject([{ reason: { kind: "assisted", eventId: "turn-0" } }]);
    const reviewed = play(recovered, transfer, reopened);
    expect(knightQueue(reviewed)).toEqual([]);
    expect(recall(reviewed, returning).concepts.at(-1)!.evidence.delayed).toEqual([]);
    expect(recall(reviewed, returning).queue.at(-1)!.reason).toMatchObject({ kind: "interval", days: 1 });
  });

  it("does not credit a missed rook board after a quick sibling solve and same-day reopen", () => {
    const missed = play(explorer(), "rook-01", visit, { outcome: "illegal-move" });
    const reopened = { ...visit, sessionId: "reopened" };
    const replayed = play(play(missed, "rook-02"), "rook-01", reopened);
    expect(recall(replayed, reopened).concepts[0]).toMatchObject({
      level: "Learning", schedule: { kind: "retry", eventId: "turn-0" },
    });
  });

  it("does not treat midnight during one Worlds visit as a retry gap without a Daily adventure", () => {
    const state = play(explorer(), "rook-01", visit, { outcome: "illegal-move" });
    const midnight = { ...visit, today: returning.today };
    expect(recall(state, midnight).queue).toEqual([]);
    expect(recall(play(state, "rook-02", midnight), midnight)).toMatchObject({
      concepts: [{ level: "Learning", schedule: { kind: "retry" } }], queue: [],
    });
  });

  it("offers retries and helped practice in a tab left open through a full intervening day", () => {
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const helped = play(explorer(), trace, visit, { assistance: "hinted" });
    const midnight = { ...visit, today: returning.today };
    const later = { ...visit, today: "2028-03-01" };
    for (const state of [miss, helped]) {
      expect(recall(state, midnight).queue).toEqual([]);
      expect(recall(state, later).queue).toMatchObject([{ activityId: transfer }]);
      expect(recall(play(state, transfer, later), later).concepts[0].level).toBe("Growing");
    }
  });

  it("uses the recorded local date across an offset and year change, not the UTC instant", () => {
    const state = play(explorer(), trace);
    Object.assign(state.profiles[0].history[0], {
      timestamp: "2028-12-31T23:30:00.000Z", timezoneOffset: -120, localDate: "2029-01-01",
    });
    const saved = importBackup(exportBackup(state), 1);
    expect(recall(saved, { ...returning, today: "2029-01-01" }).queue).toEqual([]);
    expect(recall(saved, { ...returning, today: "2029-01-02" }).queue).toMatchObject([{ reason: { dueDate: "2029-01-02" } }]);
    expect(() => recall(saved, { ...returning, today: "2029-02-29" })).toThrow();
  });

  it("offers every eligible concept once and rotates a repeatedly missed item behind unserved ones", () => {
    let state = explorer();
    state = beginVision(state, state.activeId!);
    const eligible = curriculum.recommendedOrder.flatMap(id => {
      const example = curriculum.forConcept(id).find(item => item.mode === "world" || item.mode === "round");
      return example ? [example] : [];
    });
    for (const example of eligible) {
      const visionRoundId = example.mode === "round" ? state.profiles[0].vision.round!.id : undefined;
      state = play(state, example.activityId, visit, { visionRoundId });
    }
    const queue = recall(state, returning).queue;
    expect(queue.map(item => item.conceptId)).toEqual(eligible.map(item => item.conceptId));
    for (const item of queue) {
      const exercise = curriculum.lookup(item);
      expect(["world", "round"]).toContain(exercise.mode);
      expect(exercise.variant.kind).not.toBe("guided");
    }
    state = play(state, queue[0].activityId, returning, { outcome: "wrong-answer" });
    state = play(play(state, queue[1].activityId, returning), queue[2].activityId, returning);
    expect(recall(state, returning).queue.map(item => item.conceptId)).toEqual([
      ...queue.slice(3).map(item => item.conceptId), queue[0].conceptId,
    ]);
  });
});

describe("AC-02: concept evidence", () => {
  it("keeps matching visible named pieces at Learning even across independent-looking replays", () => {
    const state = play(play(explorer(), "piece-01"), "piece-01", returning);
    expect(state.profiles[0].history.every(event => event.assistance === "independent")).toBe(true);
    const { concepts, queue } = recall(state, { ...returning, sessionId: "other" });
    expect(concepts[0]).toMatchObject({ level: "Learning", evidence: { delayed: [] }, schedule: { kind: "assisted" } });
    expect(concepts[0].evidence.independent).toBeUndefined();
    expect(queue[0].explanation).toContain("visible");
  });

  it.each([
    ["move-knight-01", visit], [transfer, { ...visit, sessionId: "reopen" }],
  ] as const)("keeps the missed board blocked across %s until two other completions", (interlude, clock) => {
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const interrupted = play(miss, interlude);
    const immediate = play(interrupted, trace, clock);
    expect(recall(immediate, clock).concepts[0].evidence.independent).toBeUndefined();
    const midnight = { ...visit, today: returning.today };
    expect(recall(play(interrupted, trace, midnight), midnight).concepts[0].evidence.independent).toBeUndefined();
    const one = play(interrupted, "piece-01", clock);
    expect(recall(play(one, trace, clock), clock).concepts.at(-1)!.evidence.independent).toBeUndefined();
    const two = play(one, "piece-02", clock);
    expect(recall(play(two, trace, clock), clock).concepts.at(-1)!.evidence.independent).toBe("turn-4");
  });

  it("counts outside work across support on another board, but restarts spacing on a miss or quick correction", () => {
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const one = play(miss, "piece-01");
    const retry = (state: LearningState) => recall(play(play(state, "piece-02"), trace)).concepts.at(-1)!;
    const guide = play(one, "move-knight-01");
    const hinted = play(one, transfer, visit, { assistance: "hinted" });
    for (const supported of [guide, hinted]) {
      expect(recall(supported).queue).toEqual([]);
      expect(recall(play(supported, "piece-02")).queue).toMatchObject([{
        conceptId: "movement.knight", reason: { kind: "retry", eventId: "turn-0" },
      }]);
    }
    expect(retry(guide)).toMatchObject({
      level: "Growing", evidence: { independent: "turn-4" }, schedule: { kind: "interval", days: 1 },
    });
    expect(retry(hinted).evidence.independent).toBe("turn-4");
    expect(retry(play(one, trace, visit, { assistance: "hinted" })).evidence.independent).toBeUndefined();
    expect(retry(play(guide, trace, visit, { outcome: "bad-trace" })).evidence.independent).toBeUndefined();
    expect(retry(play(guide, transfer)).evidence.independent).toBeUndefined();
  });

  it("restarts the gap when the missed board gets help on a different day", () => {
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const one = play(miss, "piece-01");
    const helped = play(one, trace, returning, { assistance: "hinted" });
    const after = play(helped, "piece-02", returning);
    expect(recall(after, returning).queue.some(item => item.conceptId === "movement.knight")).toBe(false);
    const early = play(after, transfer, returning);
    expect(recall(early, returning).concepts.at(-1)!.evidence.independent).toBeUndefined();
    const spaced = play(after, "piece-03", returning);
    expect(recall(spaced, returning).queue.some(item => item.conceptId === "movement.knight")).toBe(true);
    expect(recall(play(spaced, transfer, returning), returning).concepts.at(-1)!.evidence.independent).toBe("turn-5");
  });

  it("retains help and completed targets on a local date revisited after a timezone change", () => {
    function travel(state: LearningState) {
      // Successive instants on Feb 28, viewed in UTC, UTC+14, then UTC-10.
      const offsets = [0, -840, 600, 600];
      state.profiles[0].history.forEach((event, index) => {
        event.timestamp = `2028-02-28T${10 + index}:30:00.000Z`;
        event.timezoneOffset = offsets[index];
      });
      return recall(importBackup(exportBackup(state), 1)).concepts[0];
    }
    const hint = { assistance: "hinted" } as const;
    const helped = play(play(explorer(), trace, visit, hint), trace, returning, hint);
    expect(travel(play(helped, trace))).toMatchObject({
      level: "Learning", schedule: { kind: "assisted", eventId: "turn-0" },
    });
    const targets = play(play(explorer(), transfer), transfer, returning);
    expect(travel(play(play(targets, trace), transfer)).evidence.transfer).toBeUndefined();
  });

  it("remembers a corrected transfer board even when its correction earned no independent credit", () => {
    let state = play(explorer(), transfer, visit, { outcome: "bad-trace" });
    state = play(state, transfer);
    expect(recall(state).concepts[0].level).toBe("Learning");
    state = play(play(state, "piece-01"), "piece-02");
    state = play(state, trace);
    const evidence = (saved: LearningState) => recall(saved).concepts.find(c => c.conceptId === "movement.knight")!.evidence;
    expect(evidence(state).independent).toBe("turn-4");
    expect(evidence(play(state, transfer)).transfer).toBeUndefined();
    expect(evidence(play(state, transfer, returning)).transfer).toEqual({ source: "turn-4", target: "turn-5" });
  });

  it("separates a linked changed board from delayed recall and keeps the event links for both", () => {
    let state = play(explorer(), trace);
    expect(recall(state, returning).queue).toMatchObject([{ activityId: transfer, contentVersion: 1, selection: "unseen-equivalent" }]);
    state = play(state, transfer);
    expect(recall(state).concepts[0]).toMatchObject({
      level: "Growing", evidence: { independent: "turn-0", transfer: { source: "turn-0", target: "turn-1" }, delayed: [] },
    });
    state = play(state, trace, returning);
    expect(recall(state, returning).concepts[0].level).toBe("Remembered");
    const third = { today: "2028-03-03", sessionId: "third" };
    expect(recall(play(state, transfer, third), third).concepts[0]).toMatchObject({
      level: "Mastered", evidence: { delayed: ["turn-2", "turn-3"] },
    });
    const unrelated = play(play(explorer(), "move-knight-03"), transfer, returning);
    expect(recall(unrelated).concepts[0].evidence.transfer).toBeUndefined();
    const reversed = play(play(explorer(), transfer), trace);
    expect(recall(reversed).concepts[0].evidence.transfer).toBeUndefined();
    expect(recall(play(reversed, transfer)).concepts[0].evidence.transfer).toBeUndefined();
    expect(recall(play(reversed, transfer, returning)).concepts[0].evidence.transfer).toEqual({ source: "turn-1", target: "turn-2" });
  });

  it("does not promote a copied solution, requested help or a guided board", () => {
    let state = play(explorer(), "move-knight-01");
    expect(recall(state)).toMatchObject({ queue: [], concepts: [{ level: "Learning" }] });
    expect(recall(state, returning).queue[0].activityId).toBe(trace);
    state = retainHelp(state, state.activeId!, trace, "hinted");
    expect(recall(state, returning).queue[0].activityId).not.toBe(trace);
    state = play(play(state, trace), trace);
    expect(recall(state)).toMatchObject({ queue: [], concepts: [{ level: "Learning", schedule: { kind: "assisted" } }] });
    state = play(state, transfer, returning);
    expect(recall(state).concepts[0].evidence.transfer).toBeUndefined();
    const assisted = play(play(explorer(), trace), transfer, returning, { assistance: "demonstrated" });
    const reloaded = { ...returning, sessionId: "reopened" };
    expect(recall(assisted, reloaded).queue[0].reason.kind).toBe("assisted");
    expect(recall(play(assisted, transfer, reloaded), reloaded)).toMatchObject({
      queue: [], concepts: [{ level: "Growing", evidence: { delayed: [] }, schedule: { kind: "assisted", eventId: "turn-1" } }],
    });
  });

  it("rotates through unseen alternatives, then the oldest different exercise without claiming transfer", () => {
    const state = play(play(explorer(), trace), transfer);
    expect(recall(state, returning).queue).toMatchObject([{ activityId: "move-knight-03", selection: "unseen-alternative" }]);
    const practiced = play(state, "move-knight-03");
    expect(recall(practiced, returning).queue).toMatchObject([{ activityId: trace, selection: "least-recent" }]);
    const only = play(explorer(), "piece-01");
    const helped = retainHelp(only, only.activeId!, "piece-01", "hinted");
    expect(recall(helped, returning).queue).toMatchObject([{ activityId: "piece-01", selection: "pending-help" }]);
  });

  it("does not infer a mistake from legal progress or an old practice/completion pair", () => {
    const progress = play(explorer(), "rook-01", visit, { outcome: "progress" });
    expect(recall(progress, returning)).toEqual({ concepts: [], queue: [] });
    for (const outcome of ["illegal-move", "unsolved"] as const) {
      const attempt = play(progress, "rook-01", visit, { outcome });
      expect(recall(attempt, returning).queue[0].reason).toEqual({ kind: "retry", eventId: "turn-1" });
    }
    expect(recall(migrate(saves.legacyPair), returning)).toEqual(recall(migrate(saves.v4), returning));
    expect(recall(migrate(saves.v4), returning).concepts.every(c => c.level === "Learning" && c.schedule.kind === "legacy")).toBe(true);
    expect(recall(migrate(saves.v1), returning)).toEqual({ concepts: [], queue: [] });
  });
});

describe("AC-03: local replay", () => {
  it("projects saved adventures on runtimes without Map.groupBy", () => {
    const solved = play(explorer(), trace);
    const state = ensureAdventure(solved, solved.activeId!, start);
    const groupBy = Object.getOwnPropertyDescriptor(Map, "groupBy");
    try {
      Reflect.deleteProperty(Map, "groupBy");
      expect(recall(state, returning).queue).toMatchObject([{ activityId: transfer }]);
    } finally {
      if (groupBy) Object.defineProperty(Map, "groupBy", groupBy);
    }
  });

  it("does not turn a same-day four-stop Worlds visit into a replaced Daily", () => {
    let state = explorer();
    for (const id of ["piece-01", "piece-02", "piece-03", "piece-04"]) {
      state = play(state, id, visit, { assistance: "hinted" });
    }
    const reopened = { ...visit, sessionId: "reopened" };
    const before = recall(state, reopened);
    expect(before.queue).toHaveLength(4);
    expect(recall(ensureAdventure(state, state.activeId!, start), reopened)).toEqual(before);
  });

  it.each([
    [4, returning.today], [5, returning.today], [4, "2028-03-01"], [5, "2028-03-01"],
  ] as const)("preserves a resumed %i-stop Daily group on replacement on %s", (length, today) => {
    let state = explorer();
    state.profiles[0].settings.sessionLength = length;
    state = introduce(state, state.activeId!, ["piece", "coordinate"]);
    state = ensureAdventure(state, state.activeId!, start);
    const { id, missionIds } = state.profiles[0].adventure!;
    const daily = { adventureId: id, sessionId: id };
    state = play(state, missionIds[0], visit, { ...daily, outcome: "illegal-move" });
    for (const activity of missionIds) state = play(state, activity, returning, daily);
    const next = { today, sessionId: "next" };
    const before = recall(state, next);
    expect(before.concepts.find(c => c.conceptId === "movement.knight-route")).toMatchObject({
      level: "Growing", evidence: { independent: "turn-1" }, schedule: { kind: "interval" },
    });
    expect(recall(importBackup(exportBackup(state), 1), next)).toEqual(before);
    const replaced = ensureAdventure(state, state.activeId!, next.today);
    expect(replaced.profiles[0].adventure!.id).not.toBe(id);
    expect(recall(replaced, next)).toEqual(before);
    expect(recall(importBackup(exportBackup(replaced), 1), next)).toEqual(before);
  });

  it("rebuilds isolated queues after IndexedDB reload and backup without changing any route", async () => {
    const state = play(migrate(saves.v4), trace);
    const before = structuredClone(state);
    const project = (saved: LearningState) => saved.profiles.map(profile => recallFor(profile, returning));
    const [first, second] = project(state);
    expect(first).not.toEqual(second);
    expect(first.queue).toContainEqual(expect.objectContaining({ activityId: "vision-b4" }));
    expect(first.queue).toContainEqual(expect.objectContaining({ activityId: transfer }));
    expect(second.queue).not.toContainEqual(expect.objectContaining({ activityId: transfer }));
    expect(state).toEqual(before);
    await seedProgress(state);
    for (const restored of [await loadLearning(), importBackup(exportBackup(state), state.revision)]) {
      expect(project(restored)).toEqual([first, second]);
      expect(restored).toEqual(before);
      expect(recommend(restored.profiles[0], visit.sessionId)).toEqual(recommend(before.profiles[0], visit.sessionId));
      expect(ensureAdventure(restored, restored.activeId!, start)).toEqual(before);
    }
  });

  it("never schedules or spaces with hidden targets; the free board has no event", () => {
    const hidden = play(explorer(), "parent-vision-a4", visit, { visionMode: "parent" });
    expect(recall(hidden, returning)).toEqual({ queue: [], concepts: [] });
    const miss = play(hidden, trace, visit, { outcome: "bad-trace" });
    const one = play(miss, "piece-01");
    expect(recall(play(one, "parent-vision-b4", visit, { visionMode: "parent" })).queue).toEqual([]);
    expect(recall(explorer())).toEqual({ queue: [], concepts: [] });
  });
});
