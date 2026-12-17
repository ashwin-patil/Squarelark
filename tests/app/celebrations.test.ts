import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { celebrationsFor } from "../../src/celebrations";
import {
  createProfile, exportBackup, importBackup, loadLearning, resetProfile, saveEvent, saveLearning,
  type LearningState, type RecordInput,
} from "../../src/learning";
import { explorer, returning, start } from "../fixtures/recall";

const solve = (id: string, localTime = `${start}T12:00:00`, options: Partial<RecordInput> = {}): RecordInput => ({
  id, activityId: "knight-01", sessionId: "visit", outcome: "completed", assistance: "independent",
  now: new Date(localTime), ...options,
});
const active = (state: LearningState) => state.profiles.find(p => p.id === state.activeId)!;
const save = async (state: LearningState, input: RecordInput) => (await saveEvent(state, active(state).id, input)).state;
const rewards = (state: LearningState, viewed?: ReadonlySet<string>) => celebrationsFor(active(state), viewed);

describe("SQ-15 AC-01: daily prizes and personal best", () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("squarelark");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("counts the first helped solve, not a miss, parent drill, repeated solve or duplicate delivery", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("miss", undefined, { outcome: "illegal-move" }));
    state = await save(state, solve("parent", undefined, {
      activityId: "parent-vision-a4", visionMode: "parent",
    }));
    expect(rewards(state)).toEqual({ bestStreak: 1, dailyPrizes: [], unviewedPrizes: [] });

    const first = solve("first", undefined, { assistance: "demonstrated" });
    state = await save(state, first);
    const earned = rewards(state);
    expect(earned.bestStreak).toBe(1);
    expect(earned.dailyPrizes).toEqual([
      expect.objectContaining({ localDate: start, eventId: "first" }),
    ]);
    expect(await save(state, first)).toEqual(state);
    await save(state, solve("again"));
    expect(rewards(await loadLearning())).toEqual(earned);
  });

  it("counts child practice even without a solve, but not a grown-up drill, toward the best streak", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("parent", "2028-03-01T10:00:00", {
      activityId: "parent-vision-a4", visionMode: "parent",
    }));
    expect(rewards(state).bestStreak).toBe(0);
    state = await save(state, solve("solved", `${returning.today}T10:00:00`));
    state = await save(state, solve("practice", `${start}T10:00:00`, { outcome: "illegal-move" }));
    expect(rewards(state).bestStreak).toBe(2);
    expect(rewards(state).dailyPrizes.map(prize => prize.eventId)).toEqual(["solved"]);
  });

  it("keeps an interrupted reveal pending until acknowledged without removing the earned prize", async () => {
    const saved = await save(await saveLearning(explorer()), solve("first"));
    const earned = rewards(saved).dailyPrizes[0];
    expect(rewards(await loadLearning()).unviewedPrizes).toEqual([earned]);

    const later = await save(saved, solve("next", `${returning.today}T09:00:00`));
    const next = rewards(later).dailyPrizes[1];
    expect(rewards(later)).toMatchObject({ dailyPrizes: [earned, next], unviewedPrizes: [earned, next] });
    expect(rewards(await loadLearning(), new Set([earned.id]))).toEqual({
      bestStreak: 2, dailyPrizes: [earned, next], unviewedPrizes: [next],
    });
  });

  it("uses the saved local date across leap day midnight and keeps the best and prizes after a break", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("before", `${start}T23:59:59`));
    state = await save(state, solve("after", `${returning.today}T00:00:01`));
    state = await save(state, solve("march", "2028-03-01T10:00:00"));
    const beforeBreak = rewards(state);
    expect(beforeBreak.bestStreak).toBe(3);
    expect(beforeBreak.dailyPrizes.map(p => p.localDate)).toEqual([start, returning.today, "2028-03-01"]);
    expect(new Set(beforeBreak.dailyPrizes.map(p => p.cosmeticId)).size).toBe(3);
    expect(rewards(await loadLearning())).toEqual(beforeBreak);

    state = await save(state, solve("return", "2028-03-10T12:00:00"));
    expect(rewards(state).bestStreak).toBe(3);
    expect(rewards(state).unviewedPrizes).toEqual(rewards(state).dailyPrizes);
    expect(rewards(state).dailyPrizes.slice(0, 3)).toEqual(beforeBreak.dailyPrizes);
    state = await save(state, solve("clock-back", `${start}T01:00:00`));
    expect(rewards(state).dailyPrizes[0]).toEqual(beforeBreak.dailyPrizes[0]);
  });

  it("does not award anything for a failed solve write; retry commits one prize", async () => {
    const state = await saveLearning(explorer());
    const input = solve("retry");
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try { await expect(save(state, input)).rejects.toMatchObject({ name: "QuotaExceededError" }); }
    finally { put.mockRestore(); }
    expect(rewards(await loadLearning())).toEqual({ bestStreak: 0, dailyPrizes: [], unviewedPrizes: [] });
    const saved = await save(state, input);
    expect(rewards(saved).dailyPrizes).toEqual([expect.objectContaining({ eventId: input.id })]);
  });

  it("keeps profiles separate and rebuilds earned prizes from a restored backup after reset", async () => {
    let state = await save(await saveLearning(explorer()), solve("same-attempt-id"));
    const first = active(state);
    state = await saveLearning(createProfile(state, "Fern", "frog"));
    state = await save(state, solve("same-attempt-id"));
    const second = active(state);
    const firstRewards = celebrationsFor(first), secondRewards = celebrationsFor(second);
    expect(secondRewards.dailyPrizes[0].cosmeticId).toBe(firstRewards.dailyPrizes[0].cosmeticId);
    expect(celebrationsFor(second, new Set([firstRewards.dailyPrizes[0].id]))).toEqual(secondRewards);

    const backup = exportBackup(state);
    state = await saveLearning(resetProfile(state, first.id));
    expect(celebrationsFor(state.profiles.find(p => p.id === first.id)!)).toEqual({
      bestStreak: 0, dailyPrizes: [], unviewedPrizes: [],
    });
    expect(rewards(state)).toEqual(secondRewards);
    await saveLearning(importBackup(backup, state.revision), { replaceProfiles: true });
    const restored = await loadLearning();
    expect(celebrationsFor(restored.profiles.find(p => p.id === first.id)!)).toEqual(firstRewards);
    expect(rewards(restored)).toEqual(secondRewards);
  });
});
