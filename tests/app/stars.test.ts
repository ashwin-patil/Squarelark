import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recommend } from "../../src/curriculum";
import {
  createProfile, exportBackup, importBackup, loadLearning, migrate, recordEvent, resetProfile, retainHelp,
  rankFor, saveEvent, saveLearning, starsFor, type LearningState, type RecordInput,
} from "../../src/learning";
import { saves, seedProgress } from "../fixtures/progress";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

const totals = (state: LearningState, day = start) => starsFor(state.profiles[0], day);
const solve = (id: string, activityId = "knight-01", time = `${start}T12:00:00`): RecordInput => ({
  id, activityId, sessionId: "visit", outcome: "completed", assistance: "independent", now: new Date(time),
});

describe("AC-01: Lark Star identities", () => {
  it("pays a helped completion and later independent solution once, not practice or replays", () => {
    let state = explorer();
    const id = state.activeId!;
    state = retainHelp(state, id, "knight-01", "hinted");
    state = play(state, "knight-01", visit, { outcome: "illegal-move" });
    expect(state.profiles[0].stars).toMatchObject({ awards: [] });
    const helped = solve("helped");
    state = recordEvent(state, id, helped);
    expect(recordEvent(state, id, helped)).toEqual(state);
    expect(totals(state)).toMatchObject({ lifetime: 5, daily: 5, awards: [
      { reason: "completion", eventId: "helped", points: 5 },
    ] });
    state = play(state, "knight-01", returning);
    state = play(state, "knight-01", returning);
    expect(totals(state, returning.today)).toMatchObject({ lifetime: 10, daily: 5 });
    expect(totals(state).awards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect(totals(play(state, "move-knight-01")).lifetime).toBe(15);
  });

  it("stacks first independent solves, one challenge per world and a new badge", () => {
    let state = play(explorer(), "fork-01");
    expect(totals(state).awards.map(a => a.points)).toEqual([5, 5, 25]);
    state = play(state, "fork-02");
    state = play(state, "fork-03", returning);
    expect(totals(state)).toMatchObject({ lifetime: 85, daily: 45, rank: "Pawn Pioneer" });
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "badge", subject: "fork", eventId: "turn-2", points: 30 });
    expect(totals(play(state, "fork-03"))).toEqual(totals(state));
    expect(totals(play(state, "pawn-01")).lifetime).toBe(120);
  });

  it("requires a spaced independent recovery of the named miss, once per concept", () => {
    const missed = play(explorer(), "move-bishop-02", visit, { outcome: "bad-trace" });
    const claim = { starEvidence: { recallOf: "turn-0" } };
    for (const attempt of [
      () => play(missed, "move-bishop-02", visit, claim),
      () => play(missed, "move-rook-02", returning, claim),
      () => play(missed, "move-bishop-04", returning, { ...claim, assistance: "hinted" }),
      () => play(missed, "move-bishop-04", returning, { starEvidence: { recallOf: "unknown" } }),
    ]) expect(attempt).toThrow(/recall/i);
    expect(totals(play(missed, "move-bishop-04", returning)).lifetime).toBe(10);
    let state = play(missed, "move-bishop-04", returning, claim);
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "recall", subject: "movement.bishop", points: 10 });
    state = play(state, "move-bishop-02", returning, { outcome: "bad-trace" });
    state = play(state, "move-bishop-04", { today: "2028-03-02", sessionId: "later" }, { starEvidence: { recallOf: "turn-2" } });
    expect(totals(state).lifetime).toBe(20);
  });

  it("requires three ordered matching set solves and keeps the assigned day across midnight", () => {
    const step = (position: 1 | 2 | 3, day = start) => ({ starEvidence: { dailySet: { day, position } } });
    let state = play(explorer(), "knight-01", visit, step(1));
    expect(() => play(state, "knight-02", visit, step(3))).toThrow(/daily/i);
    expect(() => play(state, "knight-02", visit, { ...step(2), outcome: "unsolved" })).toThrow(/daily/i);
    expect(() => play(state, "knight-01", visit, step(2))).toThrow(/daily/i);
    state = play(state, "knight-02", visit, step(2));
    expect(() => play(state, "rook-01", returning, step(3, returning.today))).toThrow(/daily/i);
    expect(totals(state).lifetime).toBe(20);
    state = play(state, "rook-01", returning, step(3));
    expect(totals(state, returning.today)).toMatchObject({ lifetime: 45, daily: 25 });
    expect(totals(state).awards.at(-1)).toMatchObject({ reason: "daily-set", subject: start, points: 15 });
    expect(() => play(state, "rook-02", returning, step(3))).toThrow(/daily/i);
    expect(totals(play(state, "rook-01"))).toEqual(totals(state));
  });

  it("selects each rank at its boundary and keeps it until the next threshold", () => {
    const levels = [
      [0, "Little Explorer"], [50, "Pawn Pioneer"], [150, "Rook Ranger"], [300, "Bishop Adventurer"],
      [500, "Knight Scout"], [750, "Castle Guardian"], [1000, "Royal Explorer"], [1500, "Chess Hero"],
      [2500, "Squarelark Champion"],
    ] as const;
    for (const [index, [threshold, rank]] of levels.entries()) {
      expect(rankFor(threshold)).toBe(rank);
      if (index) expect(rankFor(threshold - 1)).toBe(levels[index - 1][1]);
    }
    expect(rankFor(5000)).toBe("Squarelark Champion");
  });
});

describe("AC-02: saved rewards", () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("squarelark");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("does not pay old practice/completion pairs, diagnostics or badges on upgrade", async () => {
    expect(totals(migrate(saves.legacyPair)).lifetime).toBe(0);
    const raw = { ...saves.v5, version: 6, profiles: saves.v5.profiles.map(p => ({
      ...p, journey: { ...p.journey, classicThroughRun: p.journey.run },
    })) };
    await seedProgress(raw);
    const state = await loadLearning();
    expect(state.profiles.map(p => p.history)).toEqual(raw.profiles.map(p => p.history));
    expect(state.profiles.map(p => starsFor(p, start).lifetime)).toEqual([0, 0]);
    const saved = await saveEvent(state, "fern", solve("fresh"));
    expect(saved.newAwards.map(a => a.reason)).toEqual(["completion", "independent"]);
    expect(totals(await loadLearning()).lifetime).toBe(10);
  });

  it("returns only committed deltas, survives abort/retry and rejects stale tabs", async () => {
    const state = await saveLearning(explorer()), id = state.activeId!;
    const input = solve("first");
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try {
      await expect(saveEvent(state, id, input)).rejects.toMatchObject({ name: "QuotaExceededError" });
    } finally { put.mockRestore(); }
    expect(await loadLearning()).toEqual(state);
    const committed = await saveEvent(state, id, input);
    expect(committed.newAwards.map(a => a.points)).toEqual([5, 5]);
    await expect(saveEvent(state, id, solve("stale", "rook-01"))).rejects.toThrow("Another tab");
    const retry = await saveEvent(await loadLearning(), id, input);
    expect(retry.newAwards).toEqual([]);
    const later = await saveEvent(retry.state, id, solve("stale", "rook-01"));
    expect(later.newAwards.map(a => a.eventId)).toEqual(["stale", "stale"]);
    expect(totals(await loadLearning()).lifetime).toBe(20);
  });

  it("groups by captured local day through clock reversals, breaks, backup, restore and reset", async () => {
    let state = createProfile(explorer(), "Other", "fox");
    const [a, b] = state.profiles;
    const first = solve("same", "knight-01", `${start}T23:59:59`);
    state = recordEvent(state, a.id, first);
    state = recordEvent(state, b.id, first);
    state = recordEvent(state, a.id, solve("midnight", "rook-01", `${returning.today}T00:00:00`));
    state = recordEvent(state, a.id, solve("back", "knight-01", `${start}T01:00:00`));
    state = await saveLearning(recordEvent(state, a.id, solve("later", "bishop-01", "2029-01-01T12:00:00")));
    expect(totals(state)).toMatchObject({ daily: 10, lifetime: 30 });
    expect(totals(state, returning.today).daily).toBe(10);
    expect(totals(state, "2028-12-31")).toMatchObject({ daily: 0, lifetime: 30 });
    const backup = exportBackup(state);
    const reset = await saveLearning(resetProfile(state, a.id));
    expect(reset.profiles.map(p => starsFor(p, start).lifetime)).toEqual([0, 10]);
    await saveLearning(importBackup(backup, reset.revision));
    expect((await loadLearning()).profiles).toEqual(state.profiles);
  });

  it("rejects forged, duplicated, missing and misattributed awards before replacement", async () => {
    const state = await saveLearning(play(explorer(), "fork-01"));
    const reject = (change: (profile: LearningState["profiles"][number]) => void) => {
      const backup = JSON.parse(exportBackup(state));
      change(backup.state.profiles[0]);
      expect(() => importBackup(JSON.stringify(backup), state.revision)).toThrow();
    };
    reject(p => p.stars.awards.push(p.stars.awards[0]));
    reject(p => p.stars.awards.pop());
    reject(p => { p.stars.awards[0].eventId = "elsewhere"; });
    reject(p => { p.stars.awards[1].reason = "badge"; });
    reject(p => { p.stars.awards[2].subject = "playground"; });
    reject(p => { p.history[0].assistance = "hinted"; });
    reject(p => { p.history[0].starEvidence = { recallOf: "turn-0" }; });
    reject(p => { Object.assign(p.stars.awards[0], { points: 500 }); });
    expect(await loadLearning()).toEqual(state);
  });
});

it("AC-03: participation rank neither awards mastery nor changes readiness", () => {
  let state = explorer();
  for (const id of ["fork-01", "pawn-01"]) state = play(state, id, visit, { assistance: "hinted" });
  const profile = state.profiles[0];
  expect(totals(state).rank).toBe("Pawn Pioneer");
  expect(profile.badges).toEqual([]);
  expect(recommend(profile)).toEqual(recommend(explorer().profiles[0]));
  expect(profile.journey.cursor).toBe(0);
});
