import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { recommend } from "../../src/curriculum";
import { beginVision, ensureAdventure, exportBackup, importBackup, loadLearning, migrate, retainHelp, type LearningState } from "../../src/learning";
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
      state = play(state, "piece-01", clock);
      const schedule = { kind: "interval", days, dueDate };
      expect(recall(state, clock).concepts[0].schedule).toMatchObject(schedule);
      state = play(state, "piece-01", { today, sessionId: "replay" });
      expect(recall(state, clock).queue).toEqual([]);
      expect(recall(state, { ...clock, today: dueDate }).queue).toMatchObject([
        { activityId: "piece-01", selection: "repeat", reason: schedule },
      ]);
    }
    const later = { sessionId: "welcome", today: "2030-12-30" };
    const before = recall(state, later);
    expect(before.queue).toHaveLength(1);
    expect(before.concepts[0].level).toBe("Remembered");
    expect(before.concepts[0].evidence.delayed).toHaveLength(5);
    expect(recall(play(state, "piece-01", later), later)).toMatchObject({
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
    expect(recall(play(copied, "piece-01", returning), returning).concepts[0].level).toBe("Growing");
  });

  it("uses the recorded local date across an offset and year change, not the UTC instant", () => {
    const state = play(explorer(), "piece-01");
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
    for (const id of curriculum.recommendedOrder) {
      const example = curriculum.forConcept(id).find(item => item.mode !== "parent")!;
      const visionRoundId = example.mode === "round" ? state.profiles[0].vision.round!.id : undefined;
      state = play(state, example.activityId, visit, { visionRoundId });
    }
    const queue = recall(state, returning).queue;
    expect(queue.map(item => item.conceptId)).toEqual(curriculum.recommendedOrder);
    for (const item of queue) {
      const exercise = curriculum.lookup(item);
      expect(exercise.mode).not.toBe("parent");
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
